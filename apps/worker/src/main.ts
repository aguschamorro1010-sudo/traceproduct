import { BullJobQueue, log } from '@traceproduct/api';
import { loadConfiguration } from '@traceproduct/configuration';
import { Database } from '@traceproduct/database';
import { createStorage } from '@traceproduct/storage';
import { startWorkers } from './start-workers.js';

const configuration = loadConfiguration();
const database = new Database(configuration.databaseUrl);
const queue = new BullJobQueue(configuration.redisUrl, configuration.queuePrefix);
const workers = startWorkers({
  database,
  queue,
  storage: createStorage(configuration.storage),
  webUrl: configuration.publicWebUrl,
  redisUrl: configuration.redisUrl,
  prefix: configuration.queuePrefix,
});
log('traceproduct-worker', 'service.started');

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => {
    // Running jobs finish first; the rest stay in the queue.
    void workers
      .close()
      .then(() => Promise.all([queue.close(), database.close()]))
      .finally(() => process.exit(0));
  });
}
