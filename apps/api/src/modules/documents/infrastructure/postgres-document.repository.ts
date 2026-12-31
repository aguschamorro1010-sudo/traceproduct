import type { ProductDocument } from '@traceproduct/contracts';
import type { Database } from '@traceproduct/database';
import type { DocumentRepository, StoredDocument } from '../domain/document.repository.js';

export class PostgresDocumentRepository implements DocumentRepository {
  constructor(private readonly database: Database) {}

  async list(workspaceId: string): Promise<ProductDocument[]> {
    const rows = await this.database.query<
      Omit<ProductDocument, 'createdAt'> & { createdAt: Date }
    >(
      `SELECT d.id, d.title, d.kind, d.file_name AS "fileName", d.content_type AS "contentType",
         d.size_bytes AS "sizeBytes", d.created_by AS "createdBy", d.created_at AS "createdAt",
         (SELECT count(DISTINCT v.passport_id)::int FROM document_links l
          JOIN passport_versions v ON v.id = l.passport_version_id
          WHERE l.document_id = d.id) AS "passportCount"
       FROM documents d WHERE d.workspace_id = $1 ORDER BY d.created_at DESC, d.id`,
      [workspaceId],
    );
    return rows.map((row) => ({ ...row, createdAt: row.createdAt.toISOString() }));
  }

  find(workspaceId: string, id: string): Promise<StoredDocument | null> {
    return this.database.one<StoredDocument & Record<string, unknown>>(
      `SELECT id, title, kind, file_name AS "fileName", content_type AS "contentType",
         size_bytes AS "sizeBytes", object_key AS "objectKey", created_by AS "createdBy"
       FROM documents WHERE workspace_id = $1 AND id = $2`,
      [workspaceId, id],
    );
  }

  async insert(workspaceId: string, document: StoredDocument): Promise<void> {
    await this.database.query(
      `INSERT INTO documents (id, workspace_id, title, kind, file_name, content_type,
         size_bytes, object_key, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [
        document.id,
        workspaceId,
        document.title,
        document.kind,
        document.fileName,
        document.contentType,
        document.sizeBytes,
        document.objectKey,
        document.createdBy,
      ],
    );
  }
}
