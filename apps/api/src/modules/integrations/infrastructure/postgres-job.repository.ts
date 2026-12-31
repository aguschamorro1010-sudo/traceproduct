import type { Job } from '@traceproduct/contracts';
import type { Database } from '@traceproduct/database';
import { iso, isoOrNull } from '../../../shared/dates.js';
import type {
  CatalogReader,
  JobRecord,
  JobRepository,
  JobResult,
} from '../domain/job.repository.js';

type JobRow = Omit<Job, 'createdAt' | 'finishedAt' | 'nextAttemptAt'> & {
  createdAt: Date;
  finishedAt: Date | null;
  nextAttemptAt: Date | null;
};

const JOB = `SELECT id, type, status, processed_items AS "processedItems",
    failed_items AS "failedItems", attempts, next_attempt_at AS "nextAttemptAt",
    last_error AS "lastError", result_name AS "resultName", created_by AS "createdBy",
    created_at AS "createdAt", finished_at AS "finishedAt"
  FROM integration_jobs`;

const toJob = (row: JobRow): Job => ({
  ...row,
  createdAt: iso(row.createdAt),
  finishedAt: isoOrNull(row.finishedAt),
  nextAttemptAt: isoOrNull(row.nextAttemptAt),
});

export class PostgresJobRepository implements JobRepository, CatalogReader {
  constructor(private readonly database: Database) {}

  async list(workspaceId: string): Promise<Job[]> {
    const rows = await this.database.query<JobRow>(
      `${JOB} WHERE workspace_id = $1 ORDER BY created_at DESC LIMIT 50`,
      [workspaceId],
    );
    return rows.map(toJob);
  }

  async find(workspaceId: string, id: string): Promise<Job | null> {
    const row = await this.database.one<JobRow>(`${JOB} WHERE workspace_id = $1 AND id = $2`, [
      workspaceId,
      id,
    ]);
    return row && toJob(row);
  }

  resultFile(workspaceId: string, id: string) {
    return this.database.one<{ key: string; name: string; type: string }>(
      `SELECT result_key AS key, result_name AS name, result_type AS type FROM integration_jobs
       WHERE workspace_id = $1 AND id = $2 AND result_key IS NOT NULL`,
      [workspaceId, id],
    );
  }

  async hasActive(workspaceId: string, type: Job['type']): Promise<boolean> {
    const row = await this.database.one(
      `SELECT 1 FROM integration_jobs WHERE workspace_id = $1 AND type = $2
         AND status IN ('queued', 'processing', 'waiting') LIMIT 1`,
      [workspaceId, type],
    );
    return row !== null;
  }

  async insert(job: JobRecord): Promise<void> {
    await this.database.query(
      `INSERT INTO integration_jobs (id, workspace_id, type, payload, created_by)
       VALUES ($1, $2, $3, $4, $5)`,
      [job.id, job.workspaceId, job.type, JSON.stringify(job.payload), job.createdBy],
    );
  }

  async requeueFailed(workspaceId: string, id: string): Promise<boolean> {
    const row = await this.database.one(
      `UPDATE integration_jobs SET status = 'queued', finished_at = NULL, updated_at = now()
       WHERE workspace_id = $1 AND id = $2 AND status = 'failed' RETURNING id`,
      [workspaceId, id],
    );
    return row !== null;
  }

  start(id: string, attempt: number): Promise<JobRecord | null> {
    return this.database.one<JobRecord & Record<string, unknown>>(
      `UPDATE integration_jobs SET status = 'processing', attempts = $2, next_attempt_at = NULL,
         updated_at = now()
       WHERE id = $1 AND status IN ('queued', 'processing', 'waiting')
       RETURNING id, workspace_id AS "workspaceId", type, payload, created_by AS "createdBy"`,
      [id, attempt],
    );
  }

  async wait(id: string, until: Date): Promise<void> {
    await this.database.query(
      `UPDATE integration_jobs SET status = 'waiting', next_attempt_at = $2, updated_at = now()
       WHERE id = $1`,
      [id, until],
    );
  }

  async complete(id: string, result: JobResult): Promise<void> {
    await this.database.query(
      `UPDATE integration_jobs SET status = 'completed', processed_items = $2, failed_items = $3,
         result_key = $4, result_name = $5, result_type = $6, last_error = NULL,
         finished_at = now(), updated_at = now() WHERE id = $1`,
      [
        id,
        result.processedItems,
        result.failedItems,
        result.file?.key ?? null,
        result.file?.name ?? null,
        result.file?.type ?? null,
      ],
    );
  }

  async interrupt(id: string, status: 'queued' | 'failed', error: string): Promise<void> {
    await this.database.query(
      `UPDATE integration_jobs SET status = $2, last_error = $3, updated_at = now(),
         finished_at = CASE WHEN $2 = 'failed' THEN now() END WHERE id = $1`,
      [id, status, error.slice(0, 500)],
    );
  }

  async stale(): Promise<string[]> {
    const rows = await this.database.query<{ id: string }>(
      `SELECT id FROM integration_jobs
       WHERE (status = 'queued' AND updated_at < now() - interval '30 seconds')
          OR (status = 'processing' AND updated_at < now() - interval '5 minutes')
          OR (status = 'waiting' AND next_attempt_at < now() - interval '30 seconds')
       ORDER BY created_at LIMIT 100`,
    );
    return rows.map((row) => row.id);
  }

  publications(workspaceId: string) {
    return this.database.query<{ reference: string; productName: string }>(
      `SELECT ps.public_reference AS reference, p.name AS "productName"
       FROM passports ps JOIN products p ON p.id = ps.product_id
       WHERE ps.workspace_id = $1 AND ps.current_version_id IS NOT NULL
       ORDER BY ps.public_reference`,
      [workspaceId],
    );
  }

  async publicContents(workspaceId: string): Promise<unknown[]> {
    const rows = await this.database.query<{
      reference: string;
      version: number;
      published_at: Date;
      content: Record<string, unknown>;
    }>(
      `SELECT ps.public_reference AS reference, v.version_number AS version, v.published_at,
         v.public_content - 'imageReference' AS content
       FROM passports ps JOIN passport_versions v ON v.id = ps.current_version_id
       WHERE ps.workspace_id = $1 ORDER BY ps.public_reference`,
      [workspaceId],
    );
    return rows.map((row) => ({
      reference: row.reference,
      version: row.version,
      publishedAt: iso(row.published_at),
      ...row.content,
    }));
  }
}
