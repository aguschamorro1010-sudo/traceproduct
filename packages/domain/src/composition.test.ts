import { describe, expect, it } from 'vitest';
import { parseCompositionText, Percentage, validateComposition } from './index.js';

const entry = (materialId: string, percentage: string, component = 'Principal') => ({
  materialId,
  percentage,
  component,
});
const codes = (...entries: ReturnType<typeof entry>[]) =>
  validateComposition(entries).map((issue) => issue.code);

describe('composition', () => {
  it('accepts exact totals that floating point would miss', () => {
    expect(codes(entry('a', '33.333'), entry('b', '33.333'), entry('c', '33.334'))).toEqual([]);
    expect(codes(entry('a', '0.1'), entry('b', '0.2'), entry('c', '99.7'))).toEqual([]);
  });

  it('reports an empty, short or excessive composition', () => {
    expect(codes()).toEqual(['composition_empty']);
    expect(codes(entry('a', '80'))).toEqual(['composition_total']);
    expect(codes(entry('a', '80'), entry('b', '20.001'))).toEqual(['composition_total']);
  });

  it('checks each part of the garment separately', () => {
    expect(codes(entry('a', '100'), entry('b', '100', 'Forro'))).toEqual([]);
    expect(codes(entry('a', '100'), entry('b', '90', 'Forro'))).toEqual(['composition_total']);
  });

  it('rejects duplicates and malformed percentages', () => {
    expect(codes(entry('a', '50'), entry('a', '50'))).toEqual(['duplicate_material']);
    for (const value of ['', '-1', '0', '101', '1.2345', '1e2', 'abc']) {
      expect(codes(entry('a', value))).toEqual(['invalid_percentage']);
    }
  });

  it('formats percentages canonically', () => {
    expect(Percentage.parse('80.500').toString()).toBe('80.5');
    expect(Percentage.parse('0.005').toString()).toBe('0.005');
  });

  it('reads the import notation and refuses shares without a percentage', () => {
    expect(parseCompositionText('Algodón orgánico 80,5%; Poliéster: 19.5 %')).toEqual([
      { name: 'Algodón orgánico', percentage: '80.5' },
      { name: 'Poliéster', percentage: '19.5' },
    ]);
    expect(() => parseCompositionText('Algodón')).toThrow(/formato/);
  });
});
