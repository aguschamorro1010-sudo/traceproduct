import { readFile } from 'node:fs/promises';
import { unzipSync } from 'fflate';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, waitFor, type Harness } from './harness.js';

let api: Harness;
let operator: Awaited<ReturnType<Harness['as']>>;

beforeAll(async () => {
  api = await startHarness({ worker: true });
  operator = await api.as('luna:operator-03');
});
afterAll(() => api?.stop());

const sample = (name: string) =>
  readFile(new URL(`../../../database/seed/data/${name}`, import.meta.url), 'utf8');
const startImport = (content: string, key: string) =>
  operator.upload('/imports', content, { headers: { 'Idempotency-Key': key } });
const finished = (path: string) =>
  waitFor(
    async () => (await operator.get(path)).body,
    (job) => job.status === 'completed' || job.status === 'failed',
  );
const countProducts = async () => (await operator.get('/products')).body.total as number;
const circuit = async () => (await operator.get('/integrations')).body.items[0];

describe('scenario 3: idempotent import', () => {
  it('imports 50 products once, however many times the request is repeated', async () => {
    const before = await countProducts();
    const csv = await sample('luna-textiles-50-products.csv');
    const first = await startImport(csv, 'import-2026-001');
    expect(first.status).toBe(202);
    expect(first.body).toEqual({ jobId: expect.any(String), status: 'queued' });
    const job = await finished(`/imports/${first.body.jobId}`);
    expect(job).toMatchObject({
      status: 'completed',
      totalRows: 50,
      createdRows: 50,
      failedRows: 0,
    });

    const repeated = await startImport(csv, 'import-2026-001');
    expect(repeated.status).toBe(202);
    expect(repeated.body).toEqual({ jobId: first.body.jobId, status: 'completed' });
    expect(await countProducts()).toBe(before + 50);

    const reused = await startImport(`${csv}LUN-X,Otro,,,,\n`, 'import-2026-001');
    expect([reused.status, reused.body.error.code]).toEqual([409, 'idempotency_key_reused']);

    // The same file under a new key updates the products instead of duplicating them.
    const again = await startImport(csv, 'import-2026-002');
    expect(await finished(`/imports/${again.body.jobId}`)).toMatchObject({ updatedRows: 50 });
    expect(await countProducts()).toBe(before + 50);
  });

  it('registers one job when identical requests arrive together', async () => {
    const csv = 'ProductCode,Description\nPAR-01,Paralelo\n';
    const replies = await Promise.all(
      Array.from({ length: 5 }, () => startImport(csv, 'import-parallel')),
    );
    expect(new Set(replies.map((reply) => reply.body.jobId)).size).toBe(1);
  });

  it('reports each rejected row with its reason and keeps the valid ones', async () => {
    const reply = await startImport(await sample('import-with-errors.csv'), 'import-errors');
    const job = await finished(`/imports/${reply.body.jobId}`);
    expect(job).toMatchObject({ status: 'completed', totalRows: 8, createdRows: 3, failedRows: 5 });
    const rows = await operator.get(`/imports/${job.id}/rows?outcome=rejected`);
    expect(rows.body.items.map((row: any) => row.rowNumber)).toEqual([2, 4, 5, 7, 8]);
    const reasons = rows.body.items.map((row: any) => row.reason).join('\n');
    for (const text of ['suma 95 %', 'Falta el SKU', '«XX»', 'se repite', 'No se pudo leer']) {
      expect(reasons).toContain(text);
    }
  });

  it('requires a key and a file', async () => {
    expect((await operator.upload('/imports', 'a')).body.error.code).toBe(
      'idempotency_key_required',
    );
    expect((await startImport('', 'empty')).status).toBe(400);
  });
});

describe('scenario 4: recovery from temporary failures', () => {
  it('retries an import while storage is down', async () => {
    api.storage.failNextReads = 2;
    const reply = await startImport('ProductCode,Description\nREC-01,Recuperado\n', 'recover');
    const job = await finished(`/imports/${reply.body.jobId}`);
    expect(job).toMatchObject({
      status: 'completed',
      attempts: 3,
      createdRows: 1,
      lastError: null,
    });
  });

  it('lets a person resume an import that ran out of attempts', async () => {
    api.storage.failNextReads = 5;
    const reply = await startImport('ProductCode,Description\nREC-02,Reanudado\n', 'exhausted');
    const path = `/imports/${reply.body.jobId}`;
    expect(await finished(path)).toMatchObject({ status: 'failed', attempts: 5, createdRows: 0 });
    // BullMQ removes the failed entry just after the state changes in PostgreSQL.
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect((await operator.post(`${path}/retry`)).status).toBe(202);
    expect(await finished(path)).toMatchObject({ status: 'completed', createdRows: 1 });
    expect((await operator.post(`${path}/retry`)).status).toBe(422);
  });

  it('fails at once when the file can never be read', async () => {
    const reply = await startImport('uno,dos\n1,2\n', 'broken');
    const job = await finished(`/imports/${reply.body.jobId}`);
    expect(job).toMatchObject({ status: 'failed', attempts: 1 });
    expect(job.lastError).toContain('ProductCode');
  });

  it('synchronises with an ERP that fails twice', async () => {
    await operator.patch('/integrations/demo-erp', { simulationMode: 'flaky' });
    const reply = await operator.post('/integrations/demo-erp/syncs');
    expect(reply.status).toBe(202);
    expect((await operator.post('/integrations/demo-erp/syncs')).status).toBe(409);
    expect(await finished(`/jobs/${reply.body.jobId}`)).toMatchObject({
      status: 'completed',
      attempts: 3,
      processedItems: 9,
      failedItems: 1,
    });
    expect(await circuit()).toMatchObject({ circuitState: 'closed', consecutiveFailures: 0 });
  });

  it('opens the circuit, waits, probes and recovers', async () => {
    await operator.patch('/integrations/demo-erp', { simulationMode: 'timeout' });
    const reply = await operator.post('/integrations/demo-erp/syncs');
    const path = `/jobs/${reply.body.jobId}`;
    const waiting = await waitFor(
      async () => (await operator.get(path)).body,
      (job) => job.status === 'waiting',
    );
    expect(waiting.nextAttemptAt).not.toBeNull();
    expect(waiting.lastError).toContain('no respondió');
    expect(await circuit()).toMatchObject({ circuitState: 'open', consecutiveFailures: 3 });

    await operator.patch('/integrations/demo-erp', { simulationMode: 'healthy' });
    expect(await finished(path)).toMatchObject({ status: 'completed', attempts: 4 });
    expect(await circuit()).toMatchObject({ circuitState: 'closed', nextAttemptAt: null });
  });
});

describe('background files', () => {
  it('creates a QR batch and exports', async () => {
    const batch = await operator.post('/qr-batches');
    const job = await finished(`/jobs/${batch.body.jobId}`);
    const zip = await operator.get(`/jobs/${job.id}/result`);
    const names = Object.keys(unzipSync(zip.body));
    expect(names).toHaveLength(job.processedItems + 1);
    expect(names).toContain('TP-000124.svg');

    const started = await operator.post('/exports', { format: 'products_csv' });
    await finished(`/jobs/${started.body.jobId}`);
    const csv = (await operator.get(`/jobs/${started.body.jobId}/result`)).body.toString();
    expect(csv).toContain('LUN-TS-001,Camiseta Luna,Camisetas,"Algodón 80%; Poliéster 20%",PT');

    const other = await api.as('norte:admin-01');
    expect((await other.get(`/jobs/${job.id}/result`)).status).toBe(404);
  });
});
