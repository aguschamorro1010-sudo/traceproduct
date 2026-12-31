import { ruleViolation } from '@traceproduct/domain';
import { parse } from 'csv-parse/sync';
import {
  sourceColumns,
  type ProductPage,
  type ProductSource,
  type SourceRecord,
} from '../domain/product-source.js';

const PAGE_SIZE = 50;
export const MAX_ROWS = 10_000;

// Header names ignore case. The external name wins when both spellings differ only in case.
const knownColumns = new Map<string, string>();
for (const column of Object.values(sourceColumns).flat()) {
  const key = column.toLowerCase();
  if (!knownColumns.has(key)) knownColumns.set(key, column);
}

export class CsvProductSource implements ProductSource {
  private readonly records: SourceRecord[];

  constructor(content: Buffer) {
    this.records = readCsv(content);
  }

  async fetchProducts(cursor = '0'): Promise<ProductPage> {
    const start = Number(cursor);
    const end = start + PAGE_SIZE;
    return {
      items: this.records.slice(start, end),
      total: this.records.length,
      ...(end < this.records.length ? { nextCursor: String(end) } : {}),
    };
  }
}

function readCsv(content: Buffer): SourceRecord[] {
  let text: string;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(content);
  } catch {
    throw ruleViolation('invalid_encoding', 'Guarda el archivo como CSV con codificación UTF-8.');
  }
  const header = text.split(/\r?\n/, 1)[0] ?? '';
  // Spreadsheets in many European locales export with semicolons.
  const delimiter = header.split(';').length > header.split(',').length ? ';' : ',';
  let lines: string[][];
  try {
    lines = parse(text, {
      delimiter,
      skip_empty_lines: true,
      relax_column_count: true,
      trim: true,
    }) as string[][];
  } catch (error) {
    throw ruleViolation(
      'invalid_csv',
      `No se pudo leer el CSV: ${error instanceof Error ? error.message : 'formato incorrecto'}.`,
    );
  }
  const [names = [], ...rows] = lines;
  const columns = names.map((name) => knownColumns.get(name.toLowerCase()));
  const has = (field: 'sku' | 'name') =>
    columns.some((column) => (sourceColumns[field] as readonly unknown[]).includes(column));
  if (!has('sku') || !has('name')) {
    throw ruleViolation(
      'missing_columns',
      'El CSV necesita las columnas ProductCode y Description.',
    );
  }
  if (rows.length === 0) throw ruleViolation('empty_csv', 'El CSV no contiene productos.');
  if (rows.length > MAX_ROWS) {
    throw ruleViolation('too_many_rows', `El CSV supera el máximo de ${MAX_ROWS} productos.`);
  }
  return rows.map((cells, index) => ({
    position: index + 1,
    raw: Object.fromEntries(
      columns.flatMap((column, i) => (column ? [[column, cells[i] ?? '']] : [])),
    ),
  }));
}
