import { randomUUID } from 'node:crypto';
import type { ProductDocument } from '@traceproduct/contracts';
import type { TransactionRunner } from '@traceproduct/database';
import { ruleViolation } from '@traceproduct/domain';
import type { ObjectStorage } from '@traceproduct/storage';
import type { Actor } from '../../../shared/actor.js';
import type { ActivityLog } from '../../activity/domain/activity-log.js';
import { detectDocumentType, type DocumentRepository } from '../domain/document.repository.js';

export class UploadDocument {
  constructor(
    private readonly documents: DocumentRepository,
    private readonly storage: ObjectStorage,
    private readonly activity: ActivityLog,
    private readonly transactions: TransactionRunner,
  ) {}

  async execute(
    actor: Actor,
    input: {
      title: string;
      kind: ProductDocument['kind'];
      fileName: string;
      content: Buffer;
    },
  ): Promise<ProductDocument> {
    const contentType = detectDocumentType(input.content);
    if (!contentType) {
      throw ruleViolation('unsupported_document', 'Sube un archivo PDF, PNG, JPG o de texto.');
    }
    const id = randomUUID();
    const objectKey = `workspaces/${actor.workspaceId}/documents/${id}`;
    await this.storage.put(objectKey, input.content, contentType);
    await this.transactions.run(async () => {
      await this.documents.insert(actor.workspaceId, {
        id,
        title: input.title,
        kind: input.kind,
        fileName: input.fileName,
        contentType,
        sizeBytes: input.content.length,
        objectKey,
        createdBy: actor.reference,
      });
      await this.activity.record(actor, {
        event: 'document.uploaded',
        entityType: 'document',
        entityId: id,
        details: { name: input.title },
      });
    });
    return (await this.documents.list(actor.workspaceId)).find((document) => document.id === id)!;
  }
}
