import { describe, expect, it } from 'vitest';
import {
  can,
  closedCircuit,
  diffDrafts,
  mergeDrafts,
  normalizeSku,
  passportActions,
  passportStatuses,
  recordFailure,
  requestCall,
  resolvePublicFields,
  textileTemplateV1,
  transition,
  validateContent,
} from './index.js';

const references = {
  materialIds: new Set(['cotton', 'polyester']),
  supplierIds: new Set(['supplier']),
  documentIds: new Set<string>(),
};

describe('passport lifecycle', () => {
  it('allows only the specified transitions', () => {
    const allowed = passportActions.flatMap((action) =>
      passportStatuses.flatMap((from) => {
        try {
          return [`${from}>${action}>${transition(from, action)}`];
        } catch {
          return [];
        }
      }),
    );
    expect(allowed).toEqual([
      'draft>submit_review>in_review',
      'in_review>approve>approved',
      'in_review>request_changes>draft',
      'approved>request_changes>draft',
      'approved>publish>published',
      'published>archive>archived',
    ]);
  });
});

describe('template validation', () => {
  it('separates missing fields from invalid ones', () => {
    const result = validateContent(textileTemplateV1, { manufacturingCountry: 'ZZ' }, references);
    expect(result.missing.map((issue) => issue.field)).toEqual(['fiberComposition']);
    expect(result.invalid.map((issue) => issue.code)).toEqual(['invalid_country']);
  });

  it('accepts complete content and counts progress', () => {
    const result = validateContent(
      textileTemplateV1,
      {
        manufacturingCountry: 'PT',
        fiberComposition: [
          { materialId: 'cotton', percentage: '80', component: 'Principal' },
          { materialId: 'polyester', percentage: '20', component: 'Principal' },
        ],
        careInstructions: { es: 'Lavar a 30 °C' },
      },
      references,
    );
    expect(result.invalid).toEqual([]);
    expect(result.missing).toEqual([]);
    expect(result.progress).toEqual({ completed: 3, total: 11 });
  });

  it('rejects unknown references, unknown fields and wrong shapes', () => {
    const result = validateContent(
      textileTemplateV1,
      {
        fiberComposition: [{ materialId: 'foreign', percentage: '100', component: 'Principal' }],
        suppliers: ['supplier', 'foreign'],
        documents: 'x',
        careInstructions: { fr: 'x' },
        surprise: 1,
      },
      references,
    );
    expect(result.invalid.map((issue) => issue.code).sort()).toEqual([
      'invalid_text',
      'unknown_document',
      'unknown_field',
      'unknown_material',
      'unknown_supplier',
    ]);
  });

  it('never lets a private field become public', () => {
    expect(resolvePublicFields(textileTemplateV1, ['internalNotes', 'careInstructions'])).toEqual([
      'fiberComposition',
      'manufacturingCountry',
      'careInstructions',
    ]);
  });
});

describe('draft comparison', () => {
  it('classifies changes against the common base and merges choices', () => {
    const base = { a: '1', b: '1', c: { x: 1, y: 2 } };
    const mine = { a: '2', b: '2', c: { y: 2, x: 1 } };
    const theirs = { a: '1', b: '3', c: { x: 1, y: 2 }, d: 'new' };
    expect(
      diffDrafts(base, mine, theirs).map(({ field, changedBy }) => [field, changedBy]),
    ).toEqual([
      ['a', 'mine'],
      ['b', 'both'],
      ['d', 'theirs'],
    ]);
    expect(mergeDrafts(theirs, mine, { a: 'mine', b: 'theirs', d: 'theirs' })).toEqual({
      a: '2',
      b: '3',
      c: { x: 1, y: 2 },
      d: 'new',
    });
  });
});

describe('circuit breaker', () => {
  const policy = { failureThreshold: 3, cooldownMs: 1000 };
  const at = (ms: number) => new Date(ms);

  it('opens after repeated failures, allows one probe and reopens if it fails', () => {
    let snapshot = closedCircuit;
    for (let i = 0; i < 3; i += 1) snapshot = recordFailure(snapshot, policy, at(0));
    expect(snapshot.state).toBe('open');
    expect(requestCall(snapshot, policy, at(999))).toEqual({ allowed: false, retryAt: at(1000) });

    const probe = requestCall(snapshot, policy, at(1000));
    if (!probe.allowed) throw new Error('the probe should be allowed');
    expect(probe.snapshot.state).toBe('half_open');
    expect(requestCall(probe.snapshot, policy, at(1001)).allowed).toBe(false);
    expect(recordFailure(probe.snapshot, policy, at(1500))).toMatchObject({
      state: 'open',
      nextAttemptAt: at(2500),
    });
  });
});

describe('permissions and SKU', () => {
  it('keeps review and publication away from editors', () => {
    expect(can('product_manager', 'passport:publish')).toBe(false);
    expect(can('reviewer', 'passport:publish')).toBe(true);
    expect(can('reviewer', 'passport:edit')).toBe(false);
    expect(can('consumer', 'workspace:read')).toBe(false);
  });

  it('normalises SKUs', () => {
    expect(normalizeSku(' lun-ts-001 ')).toBe('LUN-TS-001');
    expect(() => normalizeSku('=1+1')).toThrow();
  });
});
