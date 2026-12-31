import { randomUUID } from 'node:crypto';
import type { AcceptedJob, Job } from '@traceproduct/contracts';
import { conflict, notFound, ruleViolation } from '@traceproduct/domain';
import type { Actor } from '../../../shared/actor.js';
import type { JobQueue } from '../../../shared/jobs/job-queue.js';
import type { ActivityLog } from '../../activity/domain/activity-log.js';
import type { JobRecord, JobRepository } from '../domain/job.repository.js';

const events = {
  erp_sync: 'integration.sync_requested',
  qr_batch: 'qr.batch_requested',
  export: 'export.requested',
} as const;

export class StartJob {
  constructor(
    private readonly jobs: JobRepository,
    private readonly queue: JobQueue,
    private readonly activity: ActivityLog,
  ) {}

  async execute(
    actor: Actor,
    type: Job['type'],
    payload: JobRecord['payload'] = {},
  ): Promise<AcceptedJob> {
    if (type === 'erp_sync' && (await this.jobs.hasActive(actor.workspaceId, type))) {
      throw conflict('sync_in_progress', 'Ya hay una sincronización en curso.');
    }
    const id = randomUUID();
    await this.jobs.insert({
      id,
      workspaceId: actor.workspaceId,
      type,
      payload,
      createdBy: actor.reference,
    });
    await this.activity.record(actor, { event: events[type], entityType: 'job', entityId: id });
    await this.queue.enqueue('integration-jobs', id);
    return { jobId: id, status: 'queued' };
  }

  async retry(actor: Actor, id: string): Promise<AcceptedJob> {
    if (!(await this.jobs.find(actor.workspaceId, id))) throw notFound('job');
    if (!(await this.jobs.requeueFailed(actor.workspaceId, id))) {
      throw ruleViolation('job_not_failed', 'Solo se puede reintentar un trabajo fallido.');
    }
    await this.queue.enqueue('integration-jobs', id);
    return { jobId: id, status: 'queued' };
  }
}
