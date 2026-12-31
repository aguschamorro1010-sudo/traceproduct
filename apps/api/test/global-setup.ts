import { mkdtemp, rm } from 'node:fs/promises';
import { createServer, type AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { TestProject } from 'vitest/node';
// @ts-expect-error -- plain JavaScript helper without types
import { startServices } from '../../../infrastructure/local/services.mjs';

declare module 'vitest' {
  export interface ProvidedContext {
    databaseUrl: string;
    redisUrl: string;
  }
}

const freePort = () =>
  new Promise<number>((resolve) => {
    const server = createServer().listen(0, '127.0.0.1', () => {
      const { port } = server.address() as AddressInfo;
      server.close(() => resolve(port));
    });
  });

/** Uses TEST_DATABASE_URL and TEST_REDIS_URL if set (CI); otherwise starts disposable servers. */
export default async function setup(project: TestProject) {
  const { TEST_DATABASE_URL, TEST_REDIS_URL } = process.env;
  if (TEST_DATABASE_URL && TEST_REDIS_URL) {
    project.provide('databaseUrl', TEST_DATABASE_URL);
    project.provide('redisUrl', TEST_REDIS_URL);
    return undefined;
  }
  const dataDirectory = await mkdtemp(join(tmpdir(), 'traceproduct-test-'));
  const services = await startServices({
    postgresPort: await freePort(),
    redisPort: await freePort(),
    dataDirectory,
    persistent: false,
  });
  project.provide('databaseUrl', services.databaseUrl);
  project.provide('redisUrl', services.redisUrl);
  return async () => {
    await services.stop();
    await rm(dataDirectory, { recursive: true, force: true });
  };
}
