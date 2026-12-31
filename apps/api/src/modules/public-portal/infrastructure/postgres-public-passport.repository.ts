import type { Database } from '@traceproduct/database';
import type { Locale, PublicSnapshot } from '@traceproduct/domain';
import type {
  CurrentPublication,
  PublicPassportRepository,
} from '../domain/public-passport.repository.js';

export class PostgresPublicPassportRepository implements PublicPassportRepository {
  constructor(private readonly database: Database) {}

  async findCurrent(reference: string): Promise<CurrentPublication | null> {
    const row = await this.database.one<{
      id: string;
      version_number: number;
      published_at: Date;
      public_content: PublicSnapshot;
    }>(
      `SELECT ps.id, v.version_number, v.published_at, v.public_content
       FROM passports ps JOIN passport_versions v ON v.id = ps.current_version_id
       WHERE ps.public_reference = $1 AND v.status = 'published'`,
      [reference],
    );
    return (
      row && {
        passportId: row.id,
        reference,
        version: row.version_number,
        publishedAt: row.published_at.toISOString(),
        snapshot: row.public_content,
      }
    );
  }

  documentObject(id: string) {
    return this.database.one<{ objectKey: string; contentType: string; fileName: string }>(
      `SELECT object_key AS "objectKey", content_type AS "contentType", file_name AS "fileName"
       FROM documents WHERE id = $1`,
      [id],
    );
  }

  async recordView(
    publication: CurrentPublication,
    source: 'qr' | 'link',
    locale: Locale,
  ): Promise<void> {
    await this.database.query(
      `INSERT INTO passport_view_stats (passport_id, version, day, source, locale, views)
       VALUES ($1, $2, (now() AT TIME ZONE 'UTC')::date, $3, $4, 1)
       ON CONFLICT (passport_id, day, version, source, locale)
       DO UPDATE SET views = passport_view_stats.views + 1`,
      [publication.passportId, publication.version, source, locale],
    );
  }
}
