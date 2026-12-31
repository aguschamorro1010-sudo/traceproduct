export interface SourceRecord {
  /** Position in the source, starting at 1. */
  position: number;
  /** Original values under the source's own column names. */
  raw: Record<string, string>;
}

export interface ProductPage {
  items: SourceRecord[];
  total?: number;
  nextCursor?: string;
}

export interface ProductSource {
  fetchProducts(cursor?: string): Promise<ProductPage>;
}

/** Column names accepted from CSV files and the demo ERP, and the field each one feeds. */
export const sourceColumns = {
  sku: ['ProductCode', 'sku'],
  name: ['Description', 'name'],
  category: ['Category', 'category'],
  material: ['Material', 'material'],
  manufacturingCountry: ['CountryOfOrigin', 'manufacturingCountry'],
  batchNumber: ['BatchNumber', 'batchNumber'],
} as const;
export type SourceField = keyof typeof sourceColumns;

export function readField(raw: Record<string, string>, field: SourceField): string {
  for (const column of sourceColumns[field]) {
    const value = raw[column]?.trim();
    if (value) return value;
  }
  return '';
}
