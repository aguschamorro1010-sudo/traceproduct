import { createHash, randomUUID } from 'node:crypto';
import type { AcceptedJob } from '@traceproduct/contracts';
import type { TransactionRunner } from '@traceproduct/database';
import { conflict, DomainError, notFound, ruleViolation } from '@traceproduct/domain';
import type { ObjectStorage } from '@traceproduct/storage';
import type { Actor } from '../../../shared/actor.js';
import type { JobQueue } from '../../../shared/jobs/job-queue.js';
import type { ActivityLog } from '../../activity/domain/activity-log.js';
import type { ImportRecord, ImportRepository } from '../domain/import.repository.js';

export class StartImport {
  constructor(
    private readonly imports: ImportRepository,
    private readonly storage: ObjectStorage,
    private readonly queue: JobQueue,
    private readonly activity: ActivityLog,
    private readonly transactions: TransactionRunner,
  ) {}

  async execute(
    actor: Actor,
    idempotencyKey: string | undefined,
    file: { name: string; content: Buffer },
  ): Promise<AcceptedJob> {
    const key = idempotencyKey?.trim();
    if (!key || key.length > 200) {
      throw new DomainError(
        'bad_request',
        'idempotency_key_required',
        'Envía la cabecera Idempotency-Key, de hasta 200 caracteres.',
      );
    }
    const payloadHash = createHash('sha256').update(file.content).digest('hex');
    const known = await this.imports.findByKey(actor.workspaceId, key);
    if (known) return this.repeat(known, payloadHash);

    const id = randomUUID();
    const objectKey = `workspaces/${actor.workspaceId}/imports/${id}.csv`;
    await this.storage.put(objectKey, file.content, 'text/csv');
    const inserted = await this.transactions.run(async () => {
      const registered = await this.imports.insert({
        id,
        workspaceId: actor.workspaceId,
        idempotencyKey: key,
        payloadHash,
        objectKey,
        fileName: file.name,
        createdBy: actor.reference,
      });
      if (registered) {
        await this.activity.record(actor, {
          event: 'import.requested',
          entityType: 'import',
          entityId: id,
          details: { name: file.name },
        });
      }
      return registered;
    });
    if (!inserted) {
      // Two identical requests arrived together and the other one registered the key.
      return this.repeat((await this.imports.findByKey(actor.workspaceId, key))!, payloadHash);
    }
    await this.queue.enqueue('imports', id);
    return { jobId: id, status: 'queued' };
  }

  async retry(actor: Actor, id: string): Promise<AcceptedJob> {
    if (!(await this.imports.find(actor.workspaceId, id))) throw notFound('import');
    if (!(await this.imports.requeueFailed(actor.workspaceId, id))) {
      throw ruleViolation('import_not_failed', 'Solo se puede reintentar una importación fallida.');
    }
    await this.activity.record(actor, {
      event: 'import.retried',
      entityType: 'import',
      entityId: id,
    });
    await this.queue.enqueue('imports', id);
    return { jobId: id, status: 'queued' };
  }

  private async repeat(known: ImportRecord, payloadHash: string): Promise<AcceptedJob> {
    if (known.payloadHash !== payloadHash) {
      throw conflict(
        'idempotency_key_reused',
        'Esta Idempotency-Key ya se usó con un archivo diferente.',
        { jobId: known.id },
      );
    }
    if (known.status === 'queued') await this.queue.enqueue('imports', known.id);
    return { jobId: known.id, status: known.status };
  }
}
