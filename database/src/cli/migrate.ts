import { loadConfiguration } from '@traceproduct/configuration';
import { Database, migrate } from '../index.js';

const database = new Database(loadConfiguration().databaseUrl);
try {
  const names = await migrate(database);
  console.log(names.length ? `Applied: ${names.join(', ')}` : 'The database is up to date.');
} finally {
  await database.close();
}
