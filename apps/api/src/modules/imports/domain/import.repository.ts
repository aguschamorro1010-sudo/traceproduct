import type { ImportJob, ImportRow, Page } from '@traceproduct/contracts';

export interface ImportRecord {
  id: string;
  workspaceId: string;
  payloadHash: string;
  objectKey: string;
  fileName: string;
  status: ImportJob['status'];
  createdBy: string;
}

export interface ImportRepository {
  list(workspaceId: string): Promise<ImportJob[]>;
  find(workspaceId: string, id: string): Promise<ImportJob | null>;
  rows(
    workspaceId: string,
    id: string,
    query: { page: number; pageSize: number; outcome?: ImportRow['outcome'] | undefined },
  ): Promise<Page<ImportRow>>;
  findByKey(workspaceId: string, idempotencyKey: string): Promise<ImportRecord | null>;
  /** Returns false when the key is already registered in the workspace. */
  insert(record: Omit<ImportRecord, 'status'> & { idempotencyKey: string }): Promise<boolean>;
  requeueFailed(workspaceId: string, id: string): Promise<boolean>;

  // Worker side. Ids come from the queue, which only holds jobs the API created.
  start(id: string, attempt: number): Promise<ImportRecord | null>;
  setTotal(id: string, total: number): Promise<void>;
  processedRows(id: string): Promise<{ rowNumber: number; sku: string | null }[]>;
  insertRow(id: string, row: ImportRow & { productId: string | null }): Promise<void>;
  complete(id: string, workspaceId: string): Promise<ImportJob>;
  interrupt(id: string, status: 'queued' | 'failed', error: string): Promise<void>;
  stale(): Promise<string[]>;
}
export const IMPORT_REPOSITORY = Symbol('ImportRepository');
