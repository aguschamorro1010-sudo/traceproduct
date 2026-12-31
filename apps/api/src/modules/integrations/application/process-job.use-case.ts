import { DomainError } from '@traceproduct/domain';
import type { ObjectStorage } from '@traceproduct/storage';
import { strToU8, zipSync } from 'fflate';
import { log } from '../../../shared/log.js';
import {
  PermanentJobError,
  type Attempt,
} from '../../imports/application/process-import.use-case.js';
import type { ProductIntake } from '../../imports/application/product-intake.js';
import { readField, type ProductSource } from '../../imports/domain/product-source.js';
import { qrTarget } from '../../passports/application/generate-qr.use-case.js';
import type { QrRenderer } from '../../passports/domain/qr-renderer.js';
import type { ProductRepository } from '../../products/domain/product.repository.js';
import type {
  CatalogReader,
  ConnectionRepository,
  JobRecord,
  JobRepository,
  JobResult,
} from '../domain/job.repository.js';
import { CircuitOpenError, type CircuitGuard } from './circuit-guard.js';
import { toCsv } from './csv-writer.js';

export const ERP_SYSTEM = 'demo-erp';

export class ProcessJob {
  constructor(
    private readonly jobs: JobRepository,
    private readonly connections: ConnectionRepository,
    private readonly circuit: CircuitGuard,
    private readonly openErp: (workspaceId: string, attempt: number) => Promise<ProductSource>,
    private readonly intake: ProductIntake,
    private readonly products: ProductRepository,
    private readonly catalog: CatalogReader,
    private readonly qr: QrRenderer,
    private readonly storage: ObjectStorage,
    private readonly webUrl: string,
  ) {}

  /** Throws CircuitOpenError when the job must sleep; the worker then delays it. */
  async execute(id: string, attempt: Attempt): Promise<void> {
    const startedAt = performance.now();
    const job = await this.jobs.start(id, attempt.number);
    if (!job) return;
    try {
      const result = await this.work(job, attempt.number);
      await this.jobs.complete(id, result);
      log('traceproduct-worker', `${job.type}.completed`, {
        jobId: id,
        processedItems: result.processedItems,
        failedItems: result.failedItems,
        durationMs: Math.round(performance.now() - startedAt),
      });
    } catch (error) {
      if (error instanceof CircuitOpenError) {
        await this.jobs.wait(id, error.retryAt);
        throw error;
      }
      const message = error instanceof Error ? error.message : String(error);
      const permanent = error instanceof DomainError;
      const failed = permanent || attempt.isLast;
      await this.jobs.interrupt(id, failed ? 'failed' : 'queued', message);
      log('traceproduct-worker', failed ? `${job.type}.failed` : `${job.type}.retry_scheduled`, {
        jobId: id,
        attempt: attempt.number,
        reason: message,
      });
      throw permanent ? new PermanentJobError(message) : error;
    }
  }

  private work(job: JobRecord, attempt: number): Promise<JobResult> {
    if (job.type === 'erp_sync') return this.synchronise(job, attempt);
    return job.type === 'qr_batch' ? this.renderCodes(job) : this.export(job);
  }

  private async synchronise(job: JobRecord, attempt: number): Promise<JobResult> {
    const { workspaceId } = job;
    const source = await this.openErp(workspaceId, attempt);
    const result: JobResult = { processedItems: 0, failedItems: 0 };
    let cursor: string | undefined;
    do {
      const page = await this.circuit.call(workspaceId, ERP_SYSTEM, () =>
        source.fetchProducts(cursor),
      );
      for (const { raw } of page.items) {
        try {
          await this.intake.save(workspaceId, raw, ({ productId }) =>
            this.connections.linkExternal(
              workspaceId,
              ERP_SYSTEM,
              readField(raw, 'sku'),
              productId,
            ),
          );
          result.processedItems += 1;
        } catch (error) {
          if (!(error instanceof DomainError)) throw error;
          result.failedItems += 1;
        }
      }
      cursor = page.nextCursor;
    } while (cursor);
    return result;
  }

  private async renderCodes(job: JobRecord): Promise<JobResult> {
    const publications = await this.catalog.publications(job.workspaceId);
    const files: Record<string, Uint8Array> = {};
    for (const { reference } of publications) {
      files[`${reference}.svg`] = await this.qr.render(qrTarget(this.webUrl, reference), 'svg');
    }
    files['indice.csv'] = strToU8(
      toCsv(
        ['Referencia', 'Producto', 'Archivo'],
        publications.map((item) => [item.reference, item.productName, `${item.reference}.svg`]),
      ),
    );
    return this.store(
      job,
      publications.length,
      zipSync(files),
      'codigos-qr.zip',
      'application/zip',
    );
  }

  private async export(job: JobRecord): Promise<JobResult> {
    if (job.payload.format === 'passports_json') {
      const contents = await this.catalog.publicContents(job.workspaceId);
      return this.store(
        job,
        contents.length,
        Buffer.from(JSON.stringify(contents, null, 2)),
        'pasaportes.json',
        'application/json',
      );
    }
    const rows: string[][] = [];
    for (let page = 1; ; page += 1) {
      const { items, total } = await this.products.list(job.workspaceId, {
        page,
        pageSize: 100,
        sort: 'sku_asc',
      });
      for (const item of items) {
        const composition = await this.products.composition(job.workspaceId, item.id);
        rows.push([
          item.sku,
          item.name,
          item.categoryName,
          // The import notation covers one component, so only the main one is exported.
          composition
            .filter(({ component }) => component === 'Principal')
            .map(({ name, percentage }) => `${name} ${percentage}%`)
            .join('; '),
          item.manufacturingCountry ?? '',
          item.passport?.reference ?? '',
          item.passport?.status ?? '',
        ]);
      }
      if (items.length === 0 || page * 100 >= total) break;
    }
    const csv = toCsv(
      [
        'ProductCode',
        'Description',
        'CategoryName',
        'Material',
        'CountryOfOrigin',
        'PassportReference',
        'PassportStatus',
      ],
      rows,
    );
    return this.store(job, rows.length, Buffer.from(csv), 'productos.csv', 'text/csv');
  }

  private async store(
    job: JobRecord,
    processedItems: number,
    content: Uint8Array,
    name: string,
    type: string,
  ): Promise<JobResult> {
    const key = `workspaces/${job.workspaceId}/results/${job.id}`;
    await this.storage.put(key, content, type);
    return { processedItems, failedItems: 0, file: { key, name, type } };
  }
}
