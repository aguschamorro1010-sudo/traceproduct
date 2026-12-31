import type { Overview, Views } from '@traceproduct/contracts';
import type { Database } from '@traceproduct/database';
import type { AnalyticsReader } from '../domain/analytics.reader.js';

const VIEWS = `FROM passport_view_stats s JOIN passports ps ON ps.id = s.passport_id
  WHERE ps.workspace_id = $1 AND s.day > (now() AT TIME ZONE 'UTC')::date - $2::int`;

export class PostgresAnalyticsReader implements AnalyticsReader {
  constructor(private readonly database: Database) {}

  async overview(workspaceId: string): Promise<Overview> {
    const row = await this.database.one<Overview>(
      `WITH versions AS (
         SELECT v.status FROM passport_versions v JOIN passports ps ON ps.id = v.passport_id
         WHERE ps.workspace_id = $1)
       SELECT
         (SELECT count(*) FROM products WHERE workspace_id = $1)::int AS products,
         (SELECT count(*) FROM versions WHERE status = 'published')::int AS published,
         (SELECT count(*) FROM versions WHERE status = 'draft')::int AS drafts,
         (SELECT count(*) FROM versions WHERE status = 'in_review')::int AS "inReview",
         (SELECT count(*) FROM versions WHERE status = 'approved')::int AS approved,
         (SELECT coalesce(sum(s.views), 0) ${VIEWS})::int AS "viewsLast30Days",
         ((SELECT count(*) FROM import_jobs
             WHERE workspace_id = $1 AND status IN ('queued', 'processing'))
          + (SELECT count(*) FROM integration_jobs WHERE workspace_id = $1
             AND status IN ('queued', 'processing', 'waiting')))::int AS "pendingJobs"`,
      [workspaceId, 30],
    );
    return row!;
  }

  async views(workspaceId: string, days: number): Promise<Views> {
    const values = [workspaceId, days];
    const [byDay, locales, top] = await Promise.all([
      this.database.query<Views['days'][number]>(
        `WITH totals AS (SELECT s.day, s.source, sum(s.views)::int AS views ${VIEWS}
           GROUP BY s.day, s.source)
         SELECT d::date AS day,
           coalesce((SELECT views FROM totals t WHERE t.day = d::date AND source = 'qr'), 0) AS qr,
           coalesce((SELECT views FROM totals t WHERE t.day = d::date AND source = 'link'), 0)
             AS link
         FROM generate_series((now() AT TIME ZONE 'UTC')::date - $2::int + 1,
           (now() AT TIME ZONE 'UTC')::date, interval '1 day') d ORDER BY d`,
        values,
      ),
      this.database.query<Views['locales'][number]>(
        `SELECT s.locale, sum(s.views)::int AS views ${VIEWS} GROUP BY s.locale ORDER BY 2 DESC`,
        values,
      ),
      this.database.query<Views['top'][number]>(
        `SELECT ps.id AS "passportId", ps.public_reference AS reference,
           p.name AS "productName", t.views
         FROM (SELECT s.passport_id, sum(s.views)::int AS views ${VIEWS} GROUP BY s.passport_id) t
         JOIN passports ps ON ps.id = t.passport_id JOIN products p ON p.id = ps.product_id
         ORDER BY t.views DESC, p.name LIMIT 8`,
        values,
      ),
    ]);
    return { days: byDay, locales, top };
  }
}
