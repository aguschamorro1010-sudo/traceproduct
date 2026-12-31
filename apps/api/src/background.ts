import { TransientError, type CircuitPolicy } from '@traceproduct/domain';
import type { Database } from '@traceproduct/database';
import type { ObjectStorage } from '@traceproduct/storage';
import { ProcessImport } from './modules/imports/application/process-import.use-case.js';
import { ProductIntake } from './modules/imports/application/product-intake.js';
import { CsvProductSource } from './modules/imports/infrastructure/csv-product-source.js';
import { PostgresImportRepository } from './modules/imports/infrastructure/postgres-import.repository.js';
import { CircuitGuard } from './modules/integrations/application/circuit-guard.js';
import { ERP_SYSTEM, ProcessJob } from './modules/integrations/application/process-job.use-case.js';
import { DemoErpProductSource } from './modules/integrations/infrastructure/demo-erp-product-source.js';
import { PostgresConnectionRepository } from './modules/integrations/infrastructure/postgres-connection.repository.js';
import { PostgresJobRepository } from './modules/integrations/infrastructure/postgres-job.repository.js';
import { PostgresMaterialRepository } from './modules/materials/infrastructure/postgres-material.repository.js';
import { QrCodeRenderer } from './modules/passports/infrastructure/qrcode-renderer.js';
import { PostgresProductRepository } from './modules/products/infrastructure/postgres-product.repository.js';
import type { JobQueue } from './shared/jobs/job-queue.js';

export interface BackgroundOptions {
  database: Database;
  storage: ObjectStorage;
  webUrl: string;
  erpTimeoutMs?: number;
  circuit?: CircuitPolicy;
}

/** Builds the use cases that run outside HTTP. The worker process is their entry point. */
export function createBackground(options: BackgroundOptions) {
  const { database, storage, webUrl, erpTimeoutMs = 2000 } = options;
  const products = new PostgresProductRepository(database);
  const imports = new PostgresImportRepository(database);
  const jobs = new PostgresJobRepository(database);
  const connections = new PostgresConnectionRepository(database);
  const intake = new ProductIntake(products, new PostgresMaterialRepository(database), database);

  const processImport = new ProcessImport(imports, intake, async (record) => {
    let content: Buffer | null;
    try {
      content = await storage.get(record.objectKey);
    } catch (error) {
      throw new TransientError('El almacenamiento no respondió.', { cause: error });
    }
    if (!content) throw new TransientError('El archivo todavía no está disponible.');
    return new CsvProductSource(content);
  });

  const processJob = new ProcessJob(
    jobs,
    connections,
    new CircuitGuard(connections, options.circuit ?? { failureThreshold: 3, cooldownMs: 30_000 }),
    async (workspaceId, attempt) => {
      const connection = (await connections.list(workspaceId)).find(
        ({ system }) => system === ERP_SYSTEM,
      );
      return new DemoErpProductSource(
        connection?.simulationMode ?? 'healthy',
        attempt,
        erpTimeoutMs,
      );
    },
    intake,
    products,
    jobs,
    new QrCodeRenderer(),
    storage,
    webUrl,
  );

  return {
    processImport,
    processJob,
    /** Recovers jobs whose queue entry was lost, for example while Redis was down. */
    async sweep(queue: JobQueue): Promise<void> {
      for (const id of await imports.stale()) await queue.enqueue('imports', id);
      for (const id of await jobs.stale()) await queue.enqueue('integration-jobs', id);
    },
  };
}
