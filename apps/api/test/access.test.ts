import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { seedId, startHarness, type Harness } from './harness.js';

let api: Harness;
beforeAll(async () => {
  api = await startHarness();
});
afterAll(() => api?.stop());

describe('session and roles', () => {
  it('requires a session on every private route', async () => {
    for (const path of ['/products', '/passports', '/imports', '/jobs', '/activity', '/session']) {
      const reply = await api.request('GET', path);
      expect([path, reply.status]).toEqual([path, 401]);
      expect(reply.body.error).toMatchObject({ code: 'session_required' });
      expect(reply.body.error.requestId).toBe(reply.headers.get('x-request-id'));
    }
    expect((await api.request('GET', '/products', { cookie: 'tp_session=a.b.c' })).status).toBe(
      401,
    );
  });

  it('limits each role to its tasks', async () => {
    const passport = `/passports/${seedId('passport:LUN-TS-005')}`;
    const manager = await api.as('luna:product-04');
    const reviewer = await api.as('luna:reviewer-12');
    const operator = await api.as('luna:operator-03');
    expect((await manager.post(`${passport}/approve`)).status).toBe(403);
    expect((await manager.post(`${passport}/publish`)).status).toBe(403);
    expect((await reviewer.post('/products', {})).status).toBe(403);
    expect((await operator.post(`${passport}/review`)).status).toBe(403);
    expect((await reviewer.post('/integrations/demo-erp/syncs')).status).toBe(403);
    expect((await manager.put('/subscription', { planCode: 'starter' })).status).toBe(403);
  });
});

describe('workspace isolation', () => {
  it('hides another company behind 404', async () => {
    const other = await api.as('norte:admin-01');
    const product = seedId('product:LUN-TS-001');
    const passport = seedId('passport:LUN-TS-001');
    const document = seedId('document:composition');
    const replies = await Promise.all([
      other.get(`/products/${product}`),
      other.get(`/products/${product}/materials`),
      other.get(`/products/${product}/image`),
      other.patch(`/products/${product}`, { name: 'Ajeno' }),
      other.post('/passports', { productId: product }),
      other.get(`/passports/${passport}`),
      other.get(`/passports/${passport}/versions`),
      other.get(`/passports/${passport}/versions/1`),
      other.get(`/passports/${passport}/qr`),
      other.patch(`/passports/${passport}/draft`, {
        expectedRevision: 1,
        content: {},
        publicFields: [],
        fieldSources: {},
      }),
      other.post(`/passports/${passport}/review`),
      other.post(`/passports/${passport}/archive`),
      other.get(`/documents/${document}/content`),
      other.put(`/materials/${seedId('material:Lino')}`, { name: 'Ajeno' }),
      other.put(`/suppliers/${seedId('supplier:Hilaturas Ter')}`, { name: 'Ajeno', country: 'ES' }),
    ]);
    expect(replies.map((reply) => reply.status)).toEqual(replies.map(() => 404));
    for (const path of ['/products', '/passports', '/activity']) {
      expect((await other.get(path)).body.total).toBe(0);
    }
    for (const path of ['/materials', '/suppliers', '/documents', '/imports', '/jobs']) {
      expect((await other.get(path)).body.items).toEqual([]);
    }
  });

  it('allows the same SKU in two companies', async () => {
    const other = await api.as('norte:admin-01');
    const reply = await other.post('/products', {
      sku: 'LUN-TS-001',
      name: 'Propio',
      categoryId: seedId('category:tshirts'),
    });
    expect(reply.status).toBe(201);
  });

  it('refuses references that cross companies, even at database level', async () => {
    const other = await api.as('norte:admin-01');
    const reply = await other.post('/materials', {
      name: 'Lino',
      supplierId: seedId('supplier:Hilaturas Ter'),
    });
    expect(reply.status).toBe(422);
    await expect(
      api.database.query(
        'INSERT INTO materials (workspace_id, name, supplier_id) VALUES ($1, $2, $3)',
        [seedId('workspace:norte'), 'Lino', seedId('supplier:Hilaturas Ter')],
      ),
    ).rejects.toThrow(/foreign key/);
  });

  it('starts a new company empty, with its creator as administrator', async () => {
    const reply = await api.request('POST', '/workspaces', {
      json: { name: 'Taller Nuevo', country: 'ES', adminName: 'Ana' },
    });
    expect(reply.status).toBe(201);
    expect(reply.body).toMatchObject({ role: 'admin', workspace: { name: 'Taller Nuevo' } });
    const cookie = reply.headers.get('set-cookie')!.split(';')[0]!;
    expect(reply.headers.get('set-cookie')).toMatch(/HttpOnly.*SameSite=Lax/);
    expect((await api.request('GET', '/products', { cookie })).body.total).toBe(0);
  });
});

describe('catalogue and errors', () => {
  it('searches, filters, sorts and paginates', async () => {
    const admin = await api.as('luna:admin-01');
    const page = await admin.get('/products?pageSize=10&page=3&sort=sku_asc');
    expect(page.body).toMatchObject({ total: 24, page: 3, pageSize: 10 });
    expect(page.body.items).toHaveLength(4);
    expect((await admin.get('/products?search=camisa')).body.total).toBe(5);
    expect((await admin.get('/products?search=lun-ts-001')).body.items[0].name).toBe(
      'Camiseta Luna',
    );
    expect((await admin.get('/products?search=%25')).body.total).toBe(0);
    expect((await admin.get('/products?passportStatus=none')).body.total).toBe(3);
    expect((await admin.get('/products?passportStatus=in_review')).body.total).toBe(3);
  });

  it('uses one error format', async () => {
    const admin = await api.as('luna:admin-01');
    const cases = [
      [await admin.get('/products/no-es-un-id'), 400],
      [await admin.get('/products?pageSize=1000'), 400],
      [await admin.post('/products', { sku: 'x' }), 400],
      [await admin.get(`/products/${crypto.randomUUID()}`), 404],
      [await admin.get('/no-existe'), 404],
      [await admin.upload(`/products/${seedId('product:LUN-TS-001')}/image`, 'no es imagen'), 422],
      [
        await api.request('POST', '/session', {
          headers: { 'Content-Type': 'application/json' },
          json: 'x'.repeat(300_000),
        }),
        413,
      ],
    ] as const;
    for (const [reply, status] of cases) {
      expect(reply.status).toBe(status);
      expect(reply.body.error).toMatchObject({
        code: expect.any(String),
        message: expect.any(String),
        requestId: expect.any(String),
      });
    }
  });

  it('counts portal views without identifying anyone', async () => {
    const admin = await api.as('luna:admin-01');
    const total = async () => (await admin.get('/analytics/overview')).body.viewsLast30Days;
    const before = await total();
    const reply = await api.request('POST', '/public/passports/TP-000124/views', {
      json: { source: 'qr', locale: 'en' },
    });
    expect(reply.status).toBe(204);
    expect(await total()).toBe(before + 1);
    const views = (await admin.get('/analytics/views?days=30')).body;
    expect(views.days).toHaveLength(30);
    expect(views.days.reduce((sum: number, day: any) => sum + day.qr + day.link, 0)).toBe(
      before + 1,
    );
  });

  it('groups consecutive edits in one history entry', async () => {
    const editor = await api.as('luna:product-04');
    const id = seedId('passport:LUN-TS-006');
    const save = (expectedRevision: number, text: string) =>
      editor.patch(`/passports/${id}/draft`, {
        expectedRevision,
        content: { careInstructions: { es: text } },
        publicFields: [],
        fieldSources: {},
      });
    await save(1, 'uno');
    await save(2, 'dos');
    const { items } = (await editor.get(`/activity?entityId=${id}`)).body;
    expect(items.map((item: any) => item.event)).toEqual([
      'passport.draft_updated',
      'passport.draft_created',
    ]);
    expect(items[0]).toMatchObject({ actorName: 'Marco Silva', version: 1 });
  });
});
