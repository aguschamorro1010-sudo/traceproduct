import { writeFile } from 'node:fs/promises';
import { loadConfiguration, repositoryRoot } from '@traceproduct/configuration';
import { Database } from '@traceproduct/database';
import { LocalObjectStorage } from '@traceproduct/storage';
import { createApp, createOpenApi } from './create-app.js';

// The document comes from decorators, so no connection is opened.
const configuration = loadConfiguration({});
const app = await createApp({
  configuration,
  database: new Database(configuration.databaseUrl),
  storage: new LocalObjectStorage(configuration.storage.localPath),
  queue: { enqueue: () => Promise.resolve() },
});
const file = `${repositoryRoot}docs/api/openapi.json`;
await writeFile(file, `${JSON.stringify(createOpenApi(app), null, 2)}\n`);
await app.close();
console.log(`Wrote ${file}`);
