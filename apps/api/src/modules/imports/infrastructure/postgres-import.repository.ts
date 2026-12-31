import type { ImportJob, ImportRow, Page } from '@traceproduct/contracts';
import type { Database } from '@traceproduct/database';
import { notFound } from '@traceproduct/domain';
import { iso, isoOrNull } from '../../../shared/dates.js';
import type { ImportRecord, ImportRepository } from '../domain/import.repository.js';

type JobRow = Omit<ImportJob, 'createdAt' | 'finishedAt'> & {
  createdAt: Date;
  finishedAt: Date | null;
};

const JOB = `SELECT j.id, j.file_name AS "fileName", j.status, j.total_rows AS "totalRows",
    j.attempts, j.last_error AS "lastError", j.created_by AS "createdBy",
    j.created_at AS "createdAt", j.finished_at AS "finishedAt", counts.*
  FROM import_jobs j CROSS JOIN LATERAL (
    SELECT count(*)::int AS "processedRows",
      count(*) FILTER (WHERE outcome = 'created')::int AS "createdRows",
      count(*) FILTER (WHERE outcome = 'updated')::int AS "updatedRows",
      count(*) FILTER (WHERE outcome = 'rejected')::int AS "failedRows"
    FROM import_rows WHERE import_job_id = j.id) counts`;

const RECORD = `id, workspace_id AS "workspaceId", payload_hash AS "payloadHash",
  object_key AS "objectKey", file_name AS "fileName", status, created_by AS "createdBy"`;

const toJob = (row: JobRow): ImportJob => ({
  ...row,
  createdAt: iso(row.createdAt),
  finishedAt: isoOrNull(row.finishedAt),
});

export class PostgresImportRepository implements ImportRepository {
  constructor(private readonly database: Database) {}

  async list(workspaceId: string): Promise<ImportJob[]> {
    const rows = await this.database.query<JobRow>(
      `${JOB} WHERE j.workspace_id = $1 ORDER BY j.created_at DESC LIMIT 50`,
      [workspaceId],
    );
    return rows.map(toJob);
  }

  async find(workspaceId: string, id: string): Promise<ImportJob | null> {
    const row = await this.database.one<JobRow>(`${JOB} WHERE j.workspace_id = $1 AND j.id = $2`, [
      workspaceId,
      id,
    ]);
    return row && toJob(row);
  }

  async rows(
    workspaceId: string,
    id: string,
    query: { page: number; pageSize: number; outcome?: ImportRow['outcome'] | undefined },
  ): Promise<Page<ImportRow>> {
    if (!(await this.find(workspaceId, id))) throw notFound('import');
    const filter = 'import_job_id = $1 AND ($2::text IS NULL OR outcome = $2)';
    const values = [id, query.outcome ?? null];
    const total = await this.database.one<{ count: number }>(
      `SELECT count(*)::int AS count FROM import_rows WHERE ${filter}`,
      values,
    );
    const items = await this.database.query<ImportRow>(
      `SELECT row_number AS "rowNumber", outcome, sku, reason, raw FROM import_rows
       WHERE ${filter} ORDER BY row_number LIMIT $3 OFFSET $4`,
      [...values, query.pageSize, (query.page - 1) * query.pageSize],
    );
    return { items, total: total!.count, page: query.page, pageSize: query.pageSize };
  }

  findByKey(workspaceId: string, idempotencyKey: string): Promise<ImportRecord | null> {
    return this.database.one<ImportRecord & Record<string, unknown>>(
      `SELECT ${RECORD} FROM import_jobs WHERE workspace_id = $1 AND idempotency_key = $2`,
      [workspaceId, idempotencyKey],
    );
  }

  async insert(
    record: Omit<ImportRecord, 'status'> & { idempotencyKey: string },
  ): Promise<boolean> {
    const row = await this.database.one(
      `INSERT INTO import_jobs
         (id, workspace_id, idempotency_key, payload_hash, object_key, file_name, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (workspace_id, idempotency_key) DO NOTHING RETURNING id`,
      [
        record.id,
        record.workspaceId,
        record.idempotencyKey,
        record.payloadHash,
        record.objectKey,
        record.fileName,
        record.createdBy,
      ],
    );
    return row !== null;
  }

  async requeueFailed(workspaceId: string, id: string): Promise<boolean> {
    const row = await this.database.one(
      `UPDATE import_jobs SET status = 'queued', finished_at = NULL, updated_at = now()
       WHERE workspace_id = $1 AND id = $2 AND status = 'failed' RETURNING id`,
      [workspaceId, id],
    );
    return row !== null;
  }

  start(id: string, attempt: number): Promise<ImportRecord | null> {
    return this.database.one<ImportRecord & Record<string, unknown>>(
      `UPDATE import_jobs SET status = 'processing', attempts = $2,
         started_at = coalesce(started_at, now()), updated_at = now()
       WHERE id = $1 AND status IN ('queued', 'processing') RETURNING ${RECORD}`,
      [id, attempt],
    );
  }

  async setTotal(id: string, total: number): Promise<void> {
    // Also a heartbeat: it tells the sweeper that the job is alive.
    await this.database.query(
      'UPDATE import_jobs SET total_rows = $2, updated_at = now() WHERE id = $1',
      [id, total],
    );
  }

  processedRows(id: string) {
    return this.database.query<{ rowNumber: number; sku: string | null }>(
      'SELECT row_number AS "rowNumber", sku FROM import_rows WHERE import_job_id = $1',
      [id],
    );
  }

  async insertRow(id: string, row: ImportRow & { productId: string | null }): Promise<void> {
    await this.database.query(
      `INSERT INTO import_rows (import_job_id, row_number, raw, outcome, reason, sku, product_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [id, row.rowNumber, JSON.stringify(row.raw), row.outcome, row.reason, row.sku, row.productId],
    );
  }

  complete(id: string, workspaceId: string): Promise<ImportJob> {
    return this.database.run(async () => {
      await this.database.query(
        `UPDATE import_jobs SET status = 'completed', last_error = NULL,
           finished_at = now(), updated_at = now() WHERE id = $1`,
        [id],
      );
      const job = (await this.find(workspaceId, id))!;
      await this.database.query(
        `INSERT INTO usage_records (workspace_id, metric, period, quantity)
         VALUES ($1, 'imported_rows', date_trunc('month', now())::date, $2)
         ON CONFLICT (workspace_id, metric, period)
         DO UPDATE SET quantity = usage_records.quantity + EXCLUDED.quantity`,
        [workspaceId, job.processedRows - job.failedRows],
      );
      return job;
    });
  }

  async interrupt(id: string, status: 'queued' | 'failed', error: string): Promise<void> {
    await this.database.query(
      `UPDATE import_jobs SET status = $2, last_error = $3, updated_at = now(),
         finished_at = CASE WHEN $2 = 'failed' THEN now() END WHERE id = $1`,
      [id, status, error.slice(0, 500)],
    );
  }

  async stale(): Promise<string[]> {
    const rows = await this.database.query<{ id: string }>(
      `SELECT id FROM import_jobs
       WHERE (status = 'queued' AND updated_at < now() - interval '30 seconds')
          OR (status = 'processing' AND updated_at < now() - interval '5 minutes')
       ORDER BY created_at LIMIT 100`,
    );
    return rows.map((row) => row.id);
  }
}
