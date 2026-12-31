import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { seedId, startHarness, type Harness } from './harness.js';

let api: Harness;
let editor: Awaited<ReturnType<Harness['as']>>;
let reviewer: typeof editor;

beforeAll(async () => {
  api = await startHarness();
  editor = await api.as('luna:product-04');
  reviewer = await api.as('luna:reviewer-12');
});
afterAll(() => api?.stop());

const material = (name: string) => seedId(`material:${name}`);
const composition = (...shares: [string, string][]) =>
  shares.map(([name, percentage]) => ({
    materialId: material(name),
    percentage,
    component: 'Principal',
  }));

async function createPassport(sku: string) {
  const product = await editor.post('/products', {
    sku,
    name: `Producto ${sku}`,
    categoryId: seedId('category:tshirts'),
  });
  expect(product.status).toBe(201);
  const passport = await editor.post('/passports', { productId: product.body.id });
  expect(passport.status).toBe(201);
  return passport.body;
}

const save = (id: string, expectedRevision: number, content: object, extra: object = {}) =>
  editor.patch(`/passports/${id}/draft`, {
    expectedRevision,
    content,
    publicFields: ['careInstructions'],
    fieldSources: {},
    ...extra,
  });

async function publish(id: string) {
  expect((await editor.post(`/passports/${id}/review`)).status).toBe(200);
  expect((await reviewer.post(`/passports/${id}/approve`)).status).toBe(200);
  const reply = await reviewer.post(`/passports/${id}/publish`);
  expect(reply.status).toBe(200);
  return reply.body;
}

const complete = { manufacturingCountry: 'PT', fiberComposition: composition(['Algodón', '100']) };

describe('scenario 1: create a product and validate its composition', () => {
  it('rejects a duplicate SKU, whatever its case', async () => {
    const body = { sku: 'dup-01', name: 'Uno', categoryId: seedId('category:tshirts') };
    expect((await editor.post('/products', body)).body.sku).toBe('DUP-01');
    const repeated = await editor.post('/products', { ...body, sku: 'DUP-01' });
    expect(repeated.status).toBe(409);
    expect(repeated.body.error.code).toBe('sku_taken');
  });

  it('saves an unfinished composition but does not let it reach review', async () => {
    const { id } = await createPassport('COMP-01');
    const empty = await editor.post(`/passports/${id}/review`);
    expect(empty.status).toBe(422);
    expect(empty.body.error.details.issues.map((i: any) => i.field).sort()).toEqual([
      'fiberComposition',
      'manufacturingCountry',
    ]);

    const partial = await save(id, 1, {
      ...complete,
      fiberComposition: composition(['Algodón', '80'], ['Poliéster', '15.5']),
    });
    expect(partial.status).toBe(200);
    expect(partial.body.validation.invalid[0]).toMatchObject({ code: 'composition_total' });
    expect(partial.body.validation.invalid[0].message).toContain('95.5');
    expect((await editor.post(`/passports/${id}/review`)).status).toBe(422);

    await save(id, 2, {
      ...complete,
      fiberComposition: composition(['Algodón', '80'], ['Poliéster', '20']),
    });
    expect((await editor.post(`/passports/${id}/review`)).body.version.status).toBe('in_review');
  });

  it('refuses content that cannot be stored', async () => {
    const { id } = await createPassport('COMP-02');
    for (const content of [
      { surprise: true },
      { manufacturingCountry: 'ZZ' },
      { suppliers: [seedId('supplier:unknown')] },
      { careInstructions: '<b>text</b>' },
    ]) {
      const reply = await save(id, 1, content);
      expect([reply.status, reply.body.error.code]).toEqual([422, 'invalid_content']);
    }
  });
});

describe('scenario 2: the public portal and QR open the published version', () => {
  it('shows exactly the approved content and nothing private', async () => {
    const { id, reference } = await createPassport('PUB-01');
    expect((await api.request('GET', `/public/passports/${reference}`)).status).toBe(404);
    expect((await editor.get(`/passports/${id}/qr`)).status).toBe(422);

    await save(
      id,
      1,
      {
        ...complete,
        suppliers: [seedId('supplier:Hilaturas Ter')],
        careInstructions: { es: 'Lavar en frío', en: 'Cold wash' },
        repairInstructions: { es: 'No seleccionado para publicación' },
        internalNotes: { es: 'Secreto comercial' },
      },
      {
        publicFields: ['careInstructions', 'suppliers', 'internalNotes'],
        fieldSources: { careInstructions: 'Fuente reservada' },
      },
    );
    const published = await publish(id);
    expect(published.publicUrl).toBe(`https://demo.example/p/${reference}`);

    const reply = await api.request('GET', `/public/passports/${reference}`);
    expect(reply.body).toMatchObject({
      reference,
      product: { name: 'Producto PUB-01', brand: 'Luna Textiles' },
      materials: [{ name: 'Algodón', percentage: 100 }],
      manufacturingCountry: 'PT',
      version: 1,
      suppliers: [{ name: 'Hilaturas Ter', country: 'ES' }],
    });
    expect(reply.body.details.map((detail: any) => detail.key)).toEqual(['careInstructions']);
    const text = JSON.stringify(reply.body);
    for (const secret of ['Secreto', 'No seleccionado', 'reservada', '@', 'PUB-01"', id]) {
      expect(text.replace('Producto PUB-01"', '')).not.toContain(secret);
    }

    const qr = await editor.get(`/passports/${id}/qr?format=png`);
    expect(qr.headers.get('content-type')).toBe('image/png');
    expect(qr.body.subarray(1, 4).toString()).toBe('PNG');
  });

  it('keeps version 1 public while version 2 is prepared, then switches', async () => {
    const { id, reference } = await createPassport('PUB-02');
    await save(id, 1, complete);
    await publish(id);
    const read = async () => (await api.request('GET', `/public/passports/${reference}`)).body;

    const productId = (await editor.get(`/passports/${id}`)).body.product.id;
    const next = await editor.post('/passports', { productId });
    expect(next.body).toMatchObject({ id, version: { versionNumber: 2, status: 'draft' } });
    expect((await editor.post('/passports', { productId })).status).toBe(409);
    await save(id, next.body.version.revision, { ...complete, manufacturingCountry: 'ES' });
    await editor.patch(`/products/${productId}`, { name: 'Nombre nuevo' });
    expect(await read()).toMatchObject({
      version: 1,
      manufacturingCountry: 'PT',
      product: { name: 'Producto PUB-02' },
    });

    await publish(id);
    expect(await read()).toMatchObject({
      version: 2,
      manufacturingCountry: 'ES',
      product: { name: 'Nombre nuevo' },
    });
  });

  it('returns a version to draft with a note when changes are requested', async () => {
    const { id } = await createPassport('REV-01');
    await save(id, 1, complete);
    await editor.post(`/passports/${id}/review`);
    expect((await save(id, 3, complete)).body.error.code).toBe('passport_not_editable');
    expect((await reviewer.post(`/passports/${id}/publish`)).status).toBe(422);
    const returned = await reviewer.post(`/passports/${id}/request-changes`, {
      note: 'Falta el cuidado',
    });
    expect(returned.body.version).toMatchObject({
      status: 'draft',
      versionNumber: 1,
      reviewNote: 'Falta el cuidado',
    });
  });

  it('removes an archived passport from the portal and allows a new version', async () => {
    const { id, reference, product } = await createPassport('ARC-01');
    await save(id, 1, complete);
    await publish(id);
    expect((await reviewer.post(`/passports/${id}/archive`)).body.published).toBeNull();
    expect((await api.request('GET', `/public/passports/${reference}`)).status).toBe(404);
    const next = await editor.post('/passports', { productId: product.id });
    expect(next.body.version.versionNumber).toBe(2);
  });

  it('serves documents only when the current version lists them', async () => {
    const id = seedId('document:composition');
    const listed = await api.request('GET', `/public/passports/TP-000124/documents/${id}`);
    expect(listed.status).toBe(200);
    expect(listed.headers.get('content-disposition')).toMatch(/^attachment/);

    const upload = await editor.upload('/documents', 'interno', {
      name: 'nota.txt',
      form: { title: 'Nota interna', kind: 'other' },
    });
    expect(upload.status).toBe(201);
    const hidden = await api.request(
      'GET',
      `/public/passports/TP-000124/documents/${upload.body.id}`,
    );
    expect(hidden.status).toBe(404);
  });
});

describe('scenario 5: simultaneous editing', () => {
  it('answers 409 with the current draft and accepts the resolved merge', async () => {
    const { id } = await createPassport('CON-01');
    const first = await save(id, 1, complete);
    expect(first.body.version.revision).toBe(2);

    const stale = await save(id, 1, { ...complete, manufacturingCountry: 'ES' });
    expect(stale.status).toBe(409);
    expect(stale.body.error).toMatchObject({
      code: 'revision_conflict',
      details: { expectedRevision: 1, currentRevision: 2 },
    });
    const { current } = stale.body.error.details;
    expect(current.version.content.manufacturingCountry).toBe('PT');

    const merged = await save(id, current.version.revision, {
      ...current.version.content,
      manufacturingCountry: 'ES',
    });
    expect(merged.body.version).toMatchObject({
      revision: 3,
      content: { manufacturingCountry: 'ES' },
    });
  });

  it('lets exactly one of several concurrent saves win', async () => {
    const { id } = await createPassport('CON-02');
    const replies = await Promise.all(Array.from({ length: 5 }, () => save(id, 1, complete)));
    expect(replies.map((reply) => reply.status).sort()).toEqual([200, 409, 409, 409, 409]);
  });

  it('requires the expected revision', async () => {
    const { id } = await createPassport('CON-03');
    const reply = await editor.patch(`/passports/${id}/draft`, { content: {}, publicFields: [] });
    expect(reply.status).toBe(400);
  });
});

describe('scenario 6: historical versions', () => {
  it('reads an old version without changing the active publication', async () => {
    const id = seedId('passport:LUN-TS-001');
    const read = async () => (await api.request('GET', '/public/passports/TP-000124')).body;
    const before = await read();
    expect(before.version).toBe(2);

    const history = await editor.get(`/passports/${id}/versions`);
    expect(history.body.items.map((v: any) => [v.versionNumber, v.status])).toEqual([
      [3, 'draft'],
      [2, 'published'],
      [1, 'archived'],
    ]);
    const first = await editor.get(`/passports/${id}/versions/1`);
    expect(first.body.content.fiberComposition).toEqual(composition(['Algodón', '100']));
    expect((await editor.get(`/passports/${id}/versions/9`)).status).toBe(404);
    expect(await read()).toEqual(before);
  });

  it('is protected by the database itself', async () => {
    const id = seedId('version:LUN-TS-001:1');
    const change = (sql: string) => api.database.query(sql, [id]);
    await expect(
      change(`UPDATE passport_versions SET content = '{}' WHERE id = $1`),
    ).rejects.toThrow(/immutable/);
    await expect(
      change(`UPDATE passport_versions SET status = 'draft' WHERE id = $1`),
    ).rejects.toThrow(/immutable/);
    await expect(change('DELETE FROM passport_versions WHERE id = $1')).rejects.toThrow(/deleted/);
  });
});
