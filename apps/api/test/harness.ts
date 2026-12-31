import { randomUUID } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { BullJobQueue, createApp } from '@traceproduct/api';
import { loadConfiguration } from '@traceproduct/configuration';
import { Database, migrate, seed, seedId } from '@traceproduct/database';
import { LocalObjectStorage, type ObjectStorage } from '@traceproduct/storage';
import { startWorkers } from '@traceproduct/worker';
import { inject } from 'vitest';

export { seedId };

/** Storage whose next reads can be made to fail, to simulate an outage. */
export class UnreliableStorage implements ObjectStorage {
  failNextReads = 0;
  constructor(private readonly inner: ObjectStorage) {}
  put(key: string, body: Uint8Array, type: string) {
    return this.inner.put(key, body, type);
  }
  get(key: string) {
    if (this.failNextReads > 0) {
      this.failNextReads -= 1;
      return Promise.reject(new Error('simulated outage'));
    }
    return this.inner.get(key);
  }
}

export interface Reply<T = any> {
  status: number;
  body: T;
  headers: Headers;
}

export async function startHarness(options: { worker?: boolean } = {}) {
  const configuration = loadConfiguration({
    NODE_ENV: 'test',
    DATABASE_URL: inject('databaseUrl'),
    REDIS_URL: inject('redisUrl'),
    PUBLIC_WEB_URL: 'https://demo.example',
  });
  const directory = await mkdtemp(join(tmpdir(), 'traceproduct-objects-'));
  const storage = new UnreliableStorage(new LocalObjectStorage(directory));
  const database = new Database(configuration.databaseUrl);
  await migrate(database);
  await seed(database, storage, { reset: true });

  // A prefix of its own keeps queues of different test files apart.
  const prefix = `test-${randomUUID()}`;
  const queue = new BullJobQueue(configuration.redisUrl, prefix, 20);
  const app = await createApp({ configuration, database, storage, queue });
  await app.listen(0, '127.0.0.1');
  const { port } = app.getHttpServer().address() as AddressInfo;
  const base = `http://127.0.0.1:${port}/api/v1`;
  const workers = options.worker
    ? startWorkers({
        database,
        storage,
        queue,
        prefix,
        redisUrl: configuration.redisUrl,
        webUrl: configuration.publicWebUrl,
        erpTimeoutMs: 100,
        circuit: { failureThreshold: 3, cooldownMs: 700 },
      })
    : null;

  async function request(
    method: string,
    path: string,
    init: { cookie?: string; json?: unknown; form?: FormData; headers?: HeadersInit } = {},
  ): Promise<Reply> {
    const headers = new Headers(init.headers);
    if (init.cookie) headers.set('Cookie', init.cookie);
    if (init.json !== undefined) headers.set('Content-Type', 'application/json');
    const response = await fetch(`${base}${path}`, {
      method,
      headers,
      ...(init.form ? { body: init.form } : {}),
      ...(init.json === undefined ? {} : { body: JSON.stringify(init.json) }),
    });
    const type = response.headers.get('content-type') ?? '';
    const body =
      response.status === 204
        ? null
        : type.includes('json')
          ? await response.json()
          : Buffer.from(await response.arrayBuffer());
    return { status: response.status, body, headers: response.headers };
  }

  /** Signs in as a seeded member, for example "luna:reviewer-12". */
  async function as(member: string) {
    const reply = await request('POST', '/session', {
      json: { accountId: seedId(`member:${member}`) },
    });
    const cookie = reply.headers.get('set-cookie')!.split(';')[0]!;
    return {
      cookie,
      get: (path: string) => request('GET', path, { cookie }),
      post: (path: string, json?: unknown) =>
        request('POST', path, { cookie, ...(json === undefined ? {} : { json }) }),
      patch: (path: string, json: unknown) => request('PATCH', path, { cookie, json }),
      put: (path: string, json: unknown) => request('PUT', path, { cookie, json }),
      upload: (
        path: string,
        content: string | Uint8Array,
        fields: { name?: string; headers?: HeadersInit; form?: Record<string, string> } = {},
      ) => {
        const form = new FormData();
        for (const [key, value] of Object.entries(fields.form ?? {})) form.append(key, value);
        form.append('file', new Blob([content as BlobPart]), fields.name ?? 'archivo.csv');
        return request('POST', path, { cookie, form, headers: fields.headers });
      },
    };
  }

  return {
    database,
    storage,
    request,
    as,
    async stop() {
      await workers?.close();
      await app.close();
      await queue.close();
      await database.close();
      await rm(directory, { recursive: true, force: true });
    },
  };
}
export type Harness = Awaited<ReturnType<typeof startHarness>>;

export async function waitFor<T>(
  read: () => Promise<T>,
  done: (value: T) => boolean,
  timeoutMs = 15_000,
): Promise<T> {
  const limit = Date.now() + timeoutMs;
  for (;;) {
    const value = await read();
    if (done(value)) return value;
    if (Date.now() > limit) throw new Error(`Timed out. Last value: ${JSON.stringify(value)}`);
    await new Promise((resolve) => setTimeout(resolve, 40));
  }
}
