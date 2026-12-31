import type { Page, PassportQuery, PassportSummary, VersionSummary } from '@traceproduct/contracts';
import type { Database } from '@traceproduct/database';
import type {
  PassportContent,
  PassportStatus,
  PassportTemplate,
  PublicSnapshot,
} from '@traceproduct/domain';
import { iso, isoOrNull } from '../../../shared/dates.js';
import { likePattern, Parameters } from '../../../shared/sql.js';
import type {
  DraftData,
  PassportRecord,
  PassportRepository,
  PassportTarget,
  VersionRecord,
  WorkspaceReferences,
} from '../domain/passport.repository.js';

interface VersionRow {
  id: string;
  version_number: number;
  status: PassportStatus;
  revision: number;
  schema_version: string;
  content: PassportContent;
  public_fields: string[];
  field_sources: Record<string, string>;
  review_note: string | null;
  reviewed_by: string | null;
  updated_by: string;
  published_at: Date | null;
  created_at: Date;
  updated_at: Date;
  definition: PassportTemplate;
}

const VERSION = `SELECT v.*, s.definition FROM passport_versions v
  JOIN category_schemas s ON s.template_category = v.template_category
    AND s.schema_version = v.schema_version`;

const toVersion = (row: VersionRow): VersionRecord => ({
  id: row.id,
  versionNumber: row.version_number,
  status: row.status,
  revision: row.revision,
  schemaVersion: row.schema_version,
  content: row.content,
  publicFields: row.public_fields,
  fieldSources: row.field_sources,
  reviewNote: row.review_note,
  reviewedBy: row.reviewed_by,
  updatedBy: row.updated_by,
  publishedAt: isoOrNull(row.published_at),
  createdAt: iso(row.created_at),
  updatedAt: iso(row.updated_at),
  template: row.definition,
});

const SUMMARY = `FROM passports ps
  JOIN products p ON p.id = ps.product_id
  JOIN LATERAL (SELECT status, version_number, updated_at FROM passport_versions
    WHERE passport_id = ps.id ORDER BY version_number DESC LIMIT 1) latest ON true
  LEFT JOIN passport_versions current ON current.id = ps.current_version_id`;

export class PostgresPassportRepository implements PassportRepository {
  constructor(private readonly database: Database) {}

  async list(workspaceId: string, query: PassportQuery): Promise<Page<PassportSummary>> {
    const parameters = new Parameters();
    const filters = [`ps.workspace_id = ${parameters.add(workspaceId)}`];
    if (query.status) filters.push(`latest.status = ${parameters.add(query.status)}`);
    if (query.search) {
      const pattern = parameters.add(likePattern(query.search));
      filters.push(
        `(p.name ILIKE ${pattern} OR p.sku ILIKE ${pattern} OR ps.public_reference ILIKE ${pattern})`,
      );
    }
    const where = `WHERE ${filters.join(' AND ')}`;
    const total = await this.database.one<{ count: number }>(
      `SELECT count(*)::int AS count ${SUMMARY} ${where}`,
      parameters.values,
    );
    const limit = parameters.add(query.pageSize);
    const offset = parameters.add((query.page - 1) * query.pageSize);
    const rows = await this.database.query<
      Omit<PassportSummary, 'updatedAt'> & { updatedAt: Date }
    >(
      `SELECT ps.id, ps.public_reference AS reference, p.name AS "productName", p.sku,
         latest.status, latest.version_number AS "versionNumber",
         current.version_number AS "publishedVersion", latest.updated_at AS "updatedAt"
       ${SUMMARY} ${where}
       ORDER BY latest.updated_at DESC, ps.id LIMIT ${limit} OFFSET ${offset}`,
      parameters.values,
    );
    return {
      items: rows.map((row) => ({ ...row, updatedAt: iso(row.updatedAt) })),
      total: total!.count,
      page: query.page,
      pageSize: query.pageSize,
    };
  }

  async lock(workspaceId: string, id: string): Promise<PassportRecord | null> {
    await this.database.query(
      'SELECT id FROM passports WHERE workspace_id = $1 AND id = $2 FOR UPDATE',
      [workspaceId, id],
    );
    return this.find(workspaceId, id);
  }

  async find(workspaceId: string, id: string): Promise<PassportRecord | null> {
    const row = await this.database.one<{
      id: string;
      public_reference: string;
      variant_id: string | null;
      batch_id: string | null;
      product_id: string;
      name: string;
      sku: string;
      image_reference: string | null;
      current_version_id: string | null;
      current_number: number;
      current_published_at: Date;
    }>(
      `SELECT ps.*, p.name, p.sku, p.image_reference, c.version_number AS current_number,
         c.published_at AS current_published_at
       FROM passports ps JOIN products p ON p.id = ps.product_id
       LEFT JOIN passport_versions c ON c.id = ps.current_version_id
       WHERE ps.workspace_id = $1 AND ps.id = $2`,
      [workspaceId, id],
    );
    if (!row) return null;
    const latest = await this.database.one<VersionRow>(
      `${VERSION} WHERE v.passport_id = $1 ORDER BY v.version_number DESC LIMIT 1`,
      [id],
    );
    if (!latest) return null;
    return {
      id: row.id,
      reference: row.public_reference,
      product: {
        id: row.product_id,
        name: row.name,
        sku: row.sku,
        imageReference: row.image_reference,
      },
      variantId: row.variant_id,
      batchId: row.batch_id,
      published: row.current_version_id
        ? {
            versionId: row.current_version_id,
            versionNumber: row.current_number,
            publishedAt: iso(row.current_published_at),
          }
        : null,
      latest: toVersion(latest),
    };
  }

  async ensure(workspaceId: string, target: PassportTarget) {
    const values = [workspaceId, target.productId, target.variantId, target.batchId];
    const inserted = await this.database.one<{ id: string }>(
      `INSERT INTO passports (workspace_id, product_id, variant_id, batch_id)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (product_id, variant_id, batch_id) DO NOTHING RETURNING id`,
      values,
    );
    if (inserted) return { id: inserted.id, created: true };
    const existing = await this.database.one<{ id: string }>(
      `SELECT id FROM passports WHERE workspace_id = $1 AND product_id = $2
         AND variant_id IS NOT DISTINCT FROM $3 AND batch_id IS NOT DISTINCT FROM $4`,
      values,
    );
    return { id: existing!.id, created: false };
  }

  async currentTemplate(workspaceId: string, productId: string): Promise<PassportTemplate> {
    const row = await this.database.one<{ definition: PassportTemplate }>(
      `SELECT s.definition FROM products p JOIN categories c ON c.id = p.category_id
       JOIN category_schemas s ON s.template_category = c.template_category
       WHERE p.workspace_id = $1 AND p.id = $2 ORDER BY s.created_at DESC LIMIT 1`,
      [workspaceId, productId],
    );
    return row!.definition;
  }

  async references(workspaceId: string): Promise<WorkspaceReferences> {
    const brand = await this.database.one<{ name: string; default_locale: string }>(
      'SELECT name, default_locale FROM workspaces WHERE id = $1',
      [workspaceId],
    );
    const materials = await this.database.query<{ id: string; name: string }>(
      'SELECT id, name FROM materials WHERE workspace_id = $1',
      [workspaceId],
    );
    const suppliers = await this.database.query<{ id: string; name: string; country: string }>(
      'SELECT id, name, country FROM suppliers WHERE workspace_id = $1',
      [workspaceId],
    );
    const documents = await this.database.query<{ id: string; title: string; kind: string }>(
      'SELECT id, title, kind FROM documents WHERE workspace_id = $1',
      [workspaceId],
    );
    const byId = <T extends { id: string }>(rows: T[]) => new Map(rows.map((row) => [row.id, row]));
    return {
      brand: { name: brand!.name, defaultLocale: brand!.default_locale },
      materials: byId(materials),
      suppliers: byId(suppliers),
      documents: byId(documents),
    };
  }

  async insertDraft(
    passportId: string,
    versionNumber: number,
    template: PassportTemplate,
    draft: DraftData,
    author: string,
  ): Promise<void> {
    await this.database.query(
      `INSERT INTO passport_versions (passport_id, version_number, template_category,
         schema_version, content, field_sources, public_fields, updated_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [
        passportId,
        versionNumber,
        template.category,
        template.schemaVersion,
        JSON.stringify(draft.content),
        JSON.stringify(draft.fieldSources),
        draft.publicFields,
        author,
      ],
    );
  }

  async saveDraft(
    versionId: string,
    expectedRevision: number,
    draft: DraftData,
    author: string,
  ): Promise<boolean> {
    const row = await this.database.one(
      `UPDATE passport_versions SET content = $3, field_sources = $4, public_fields = $5,
         updated_by = $6, updated_at = now(), revision = revision + 1
       WHERE id = $1 AND revision = $2 AND status = 'draft' RETURNING id`,
      [
        versionId,
        expectedRevision,
        JSON.stringify(draft.content),
        JSON.stringify(draft.fieldSources),
        draft.publicFields,
        author,
      ],
    );
    return row !== null;
  }

  async linkDocuments(versionId: string, documentIds: readonly string[]): Promise<void> {
    await this.database.query('DELETE FROM document_links WHERE passport_version_id = $1', [
      versionId,
    ]);
    await this.database.query(
      `INSERT INTO document_links (passport_version_id, document_id)
       SELECT DISTINCT $1::uuid, unnest($2::uuid[])`,
      [versionId, documentIds],
    );
  }

  async changeStatus(
    versionId: string,
    change: { status: PassportStatus; reviewNote: string | null; reviewedBy: string | null },
    author: string,
  ): Promise<void> {
    await this.database.query(
      `UPDATE passport_versions SET status = $2, review_note = $3, reviewed_by = $4,
         updated_by = $5, updated_at = now(), revision = revision + 1 WHERE id = $1`,
      [versionId, change.status, change.reviewNote, change.reviewedBy, author],
    );
  }

  async publish(
    passport: PassportRecord,
    versionId: string,
    snapshot: PublicSnapshot,
    author: string,
  ): Promise<void> {
    if (passport.published) {
      await this.database.query("UPDATE passport_versions SET status = 'archived' WHERE id = $1", [
        passport.published.versionId,
      ]);
    }
    await this.database.query(
      `UPDATE passport_versions SET status = 'published', public_content = $2,
         published_at = now(), updated_at = now(), updated_by = $3, revision = revision + 1
       WHERE id = $1`,
      [versionId, JSON.stringify(snapshot), author],
    );
    await this.database.query('UPDATE passports SET current_version_id = $2 WHERE id = $1', [
      passport.id,
      versionId,
    ]);
    await this.recordPublication(
      'passport.published',
      passport.id,
      passport.latest.versionNumber,
      author,
    );
  }

  async archive(passport: PassportRecord, author: string): Promise<void> {
    const { versionId, versionNumber } = passport.published!;
    await this.database.query('UPDATE passports SET current_version_id = NULL WHERE id = $1', [
      passport.id,
    ]);
    await this.database.query("UPDATE passport_versions SET status = 'archived' WHERE id = $1", [
      versionId,
    ]);
    await this.recordPublication('passport.archived', passport.id, versionNumber, author);
  }

  async versions(passportId: string): Promise<VersionSummary[]> {
    const rows = await this.database.query<VersionRow>(
      `${VERSION} WHERE v.passport_id = $1 ORDER BY v.version_number DESC`,
      [passportId],
    );
    return rows.map(toVersion).map((version) => ({
      versionNumber: version.versionNumber,
      status: version.status,
      schemaVersion: version.schemaVersion,
      reviewedBy: version.reviewedBy,
      updatedBy: version.updatedBy,
      publishedAt: version.publishedAt,
      updatedAt: version.updatedAt,
    }));
  }

  async version(passportId: string, versionNumber: number): Promise<VersionRecord | null> {
    const row = await this.database.one<VersionRow>(
      `${VERSION} WHERE v.passport_id = $1 AND v.version_number = $2`,
      [passportId, versionNumber],
    );
    return row && toVersion(row);
  }

  private async recordPublication(event: string, id: string, version: number, author: string) {
    await this.database.query(
      `INSERT INTO publication_events (event, passport_id, version, actor_reference)
       VALUES ($1, $2, $3, $4)`,
      [event, id, version, author],
    );
  }
}
