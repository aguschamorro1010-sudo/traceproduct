export type QueueName = 'imports' | 'integration-jobs';

/** PostgreSQL holds the state of a job; the queue only carries its id to a worker. */
export interface JobQueue {
  /**
   * Never throws: if Redis is down the job stays `queued` in PostgreSQL and the worker's
   * sweeper enqueues it later. Enqueuing an id that is already waiting does nothing.
   */
  enqueue(queue: QueueName, jobId: string): Promise<void>;
}
