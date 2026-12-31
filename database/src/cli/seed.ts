import { loadConfiguration } from '@traceproduct/configuration';
import { createStorage, S3ObjectStorage } from '@traceproduct/storage';
import { Database, isSeeded, seed } from '../index.js';

// --if-empty: leave an existing demo alone. --reset: erase ALL data and start again.
const configuration = loadConfiguration();
const database = new Database(configuration.databaseUrl);
try {
  const reset = process.argv.includes('--reset');
  if (!reset && (await isSeeded(database))) {
    console.log('The database already has data. Use --reset to erase it and seed again.');
    if (!process.argv.includes('--if-empty')) process.exitCode = 1;
  } else {
    if (reset && configuration.environment === 'production') {
      throw new Error('--reset is not available in production');
    }
    const storage = createStorage(configuration.storage);
    if (storage instanceof S3ObjectStorage && configuration.storage.endpoint) {
      await storage.ensureBucket();
    }
    await seed(database, storage, { reset });
    console.log('Seeded the Luna Textiles demo with fictional data.');
  }
} finally {
  await database.close();
}
