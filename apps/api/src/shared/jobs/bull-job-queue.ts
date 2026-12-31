import { Queue } from 'bullmq';
import { log } from '../log.js';
import type { JobQueue, QueueName } from './job-queue.js';

export const MAX_ATTEMPTS = 5;

export class BullJobQueue implements JobQueue {
  private readonly queues: Record<QueueName, Queue>;

  constructor(
    redisUrl: string,
    prefix: string,
    private readonly backoffMs = 1000,
  ) {
    const create = (name: QueueName) => {
      const queue = new Queue(name, {
        prefix,
        // Fail fast instead of holding an HTTP request while Redis is unreachable.
        connection: { url: redisUrl, enableOfflineQueue: false, maxRetriesPerRequest: 1 },
      });
      queue.on('error', () => undefined);
      return queue;
    };
    this.queues = { imports: create('imports'), 'integration-jobs': create('integration-jobs') };
  }

  async enqueue(name: QueueName, jobId: string): Promise<void> {
    try {
      await this.queues[name].waitUntilReady();
      await this.queues[name].add(
        name,
        { jobId },
        {
          jobId,
          attempts: MAX_ATTEMPTS,
          backoff: { type: 'exponential', delay: this.backoffMs },
          removeOnComplete: true,
          removeOnFail: true,
        },
      );
    } catch (error) {
      log('traceproduct-queue', 'job.enqueue_deferred', {
        jobId,
        reason: error instanceof Error ? error.message : String(error),
      });
    }
  }

  async close(): Promise<void> {
    await Promise.all(Object.values(this.queues).map((queue) => queue.close()));
  }
}
