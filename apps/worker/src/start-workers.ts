import {
  CircuitOpenError,
  createBackground,
  log,
  PermanentJobError,
  type Attempt,
  type BackgroundOptions,
  type JobQueue,
  type QueueName,
} from '@traceproduct/api';
import { DelayedError, UnrecoverableError, Worker, type Job } from 'bullmq';

export interface WorkerOptions extends BackgroundOptions {
  redisUrl: string;
  prefix: string;
  queue: JobQueue;
  sweepEveryMs?: number;
}

/** Connects BullMQ to the use cases. Retries and delays are the only logic here. */
export function startWorkers(options: WorkerOptions): { close(): Promise<void> } {
  const background = createBackground(options);

  const consume = (
    name: QueueName,
    execute: (jobId: string, attempt: Attempt) => Promise<unknown>,
  ) => {
    const worker = new Worker(
      name,
      async (job: Job<{ jobId: string }>, token) => {
        const attempt = {
          number: job.attemptsMade + 1,
          isLast: job.attemptsMade + 1 >= (job.opts.attempts ?? 1),
        };
        try {
          await execute(job.data.jobId, attempt);
        } catch (error) {
          if (error instanceof CircuitOpenError) {
            // Waiting for the circuit does not use up one of the job's attempts.
            await job.moveToDelayed(error.retryAt.getTime(), token);
            throw new DelayedError();
          }
          if (error instanceof PermanentJobError) throw new UnrecoverableError(error.message);
          throw error;
        }
      },
      {
        prefix: options.prefix,
        connection: { url: options.redisUrl, maxRetriesPerRequest: null },
        concurrency: 2,
      },
    );
    worker.on('error', (error) =>
      log('traceproduct-worker', 'queue.error', { queue: name, reason: error.message }),
    );
    return worker;
  };

  const workers = [
    consume('imports', (id, attempt) => background.processImport.execute(id, attempt)),
    consume('integration-jobs', (id, attempt) => background.processJob.execute(id, attempt)),
  ];

  const sweep = () =>
    background.sweep(options.queue).catch((error: Error) => {
      log('traceproduct-worker', 'sweep.failed', { reason: error.message });
    });
  void sweep();
  const timer = setInterval(sweep, options.sweepEveryMs ?? 30_000);

  return {
    async close() {
      clearInterval(timer);
      await Promise.all(workers.map((worker) => worker.close()));
    },
  };
}
