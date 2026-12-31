import type { ImportJob } from '@traceproduct/contracts';
import { DomainError } from '@traceproduct/domain';
import { log } from '../../../shared/log.js';
import type { ImportRecord, ImportRepository } from '../domain/import.repository.js';
import type { ProductSource } from '../domain/product-source.js';
import type { ProductIntake } from './product-intake.js';

export interface Attempt {
  number: number;
  isLast: boolean;
}

/** The job is over for good; retrying cannot help. */
export class PermanentJobError extends Error {}

export class ProcessImport {
  constructor(
    private readonly imports: ImportRepository,
    private readonly intake: ProductIntake,
    private readonly openSource: (record: ImportRecord) => Promise<ProductSource>,
  ) {}

  /** Safe to run again after a crash: rows already recorded are skipped. */
  async execute(id: string, attempt: Attempt): Promise<ImportJob | null> {
    const startedAt = performance.now();
    const record = await this.imports.start(id, attempt.number);
    if (!record) return null;
    try {
      await this.processRows(record);
      const job = await this.imports.complete(id, record.workspaceId);
      log('traceproduct-worker', 'import.completed', {
        jobId: id,
        processedRows: job.processedRows,
        failedRows: job.failedRows,
        durationMs: Math.round(performance.now() - startedAt),
      });
      return job;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      const permanent = error instanceof DomainError;
      const failed = permanent || attempt.isLast;
      await this.imports.interrupt(id, failed ? 'failed' : 'queued', message);
      log('traceproduct-worker', failed ? 'import.failed' : 'import.retry_scheduled', {
        jobId: id,
        attempt: attempt.number,
        reason: message,
      });
      throw permanent ? new PermanentJobError(message) : error;
    }
  }

  private async processRows(record: ImportRecord): Promise<void> {
    const source = await this.openSource(record);
    const previous = await this.imports.processedRows(record.id);
    const done = new Set(previous.map((row) => row.rowNumber));
    const skus = new Set(previous.flatMap((row) => row.sku ?? []));

    let cursor: string | undefined;
    do {
      const page = await source.fetchProducts(cursor);
      if (page.total !== undefined) await this.imports.setTotal(record.id, page.total);
      for (const { position: rowNumber, raw } of page.items) {
        if (done.has(rowNumber)) continue;
        try {
          await this.intake.save(record.workspaceId, raw, async ({ outcome, productId, sku }) => {
            if (skus.has(sku)) {
              throw new DomainError(
                'rule',
                'sku_repeated',
                `El SKU ${sku} se repite en el archivo.`,
              );
            }
            await this.imports.insertRow(record.id, {
              rowNumber,
              raw,
              outcome,
              sku,
              reason: null,
              productId,
            });
            skus.add(sku);
          });
        } catch (error) {
          // A rule violation rejects the row. Anything else is a failure of the job.
          if (!(error instanceof DomainError)) throw error;
          await this.imports.insertRow(record.id, {
            rowNumber,
            raw,
            outcome: 'rejected',
            sku: null,
            reason: error.message,
            productId: null,
          });
        }
      }
      cursor = page.nextCursor;
    } while (cursor);
  }
}
