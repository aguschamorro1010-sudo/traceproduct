import { loadConfiguration } from '@traceproduct/configuration';
import { Database } from '@traceproduct/database';
import { SwaggerModule } from '@nestjs/swagger';
import { createStorage } from '@traceproduct/storage';
import { createApp, createOpenApi } from './create-app.js';
import { BullJobQueue } from './shared/jobs/bull-job-queue.js';
import { log } from './shared/log.js';

const configuration = loadConfiguration();
const database = new Database(configuration.databaseUrl);
const queue = new BullJobQueue(configuration.redisUrl, configuration.queuePrefix);
const app = await createApp({
  configuration,
  database,
  queue,
  storage: createStorage(configuration.storage),
});
SwaggerModule.setup('api/docs', app, createOpenApi(app), { jsonDocumentUrl: 'api/openapi.json' });
await app.listen(configuration.apiPort);
log('traceproduct-api', 'service.started', { port: configuration.apiPort });

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => {
    void app
      .close()
      .then(() => Promise.all([queue.close(), database.close()]))
      .finally(() => process.exit(0));
  });
}
