import { describe, expect, it } from 'vitest';
import { CsvProductSource } from './csv-product-source.js';

const read = (text: string) => new CsvProductSource(Buffer.from(text)).fetchProducts();

describe('CsvProductSource', () => {
  it('reads commas, semicolons, quotes and a byte order mark', async () => {
    const expected = { ProductCode: 'A-1', Description: 'Uno, dos', Material: 'Lino 100%' };
    const comma = await read(
      '\uFEFFProductCode,Description,Material,Extra\nA-1,"Uno, dos",Lino 100%,x\n',
    );
    const semicolon = await read('productcode;DESCRIPTION;Material\nA-1;Uno, dos;Lino 100%\n');
    expect(comma.items[0]?.raw).toEqual(expected);
    expect(semicolon.items[0]?.raw).toEqual(expected);
  });

  it('pages through the file and reports the total', async () => {
    const rows = Array.from({ length: 120 }, (_, i) => `SKU-${i},Producto ${i}`).join('\n');
    const source = new CsvProductSource(Buffer.from(`ProductCode,Description\n${rows}`));
    const positions: number[] = [];
    let cursor: string | undefined;
    do {
      const page = await source.fetchProducts(cursor);
      expect(page.total).toBe(120);
      positions.push(...page.items.map((item) => item.position));
      cursor = page.nextCursor;
    } while (cursor);
    expect(positions).toEqual(Array.from({ length: 120 }, (_, i) => i + 1));
  });

  it('refuses files that cannot be interpreted', () => {
    const open = (content: Buffer) => () => new CsvProductSource(content);
    expect(open(Buffer.from('a,b\n1,2'))).toThrow(/ProductCode/);
    expect(open(Buffer.from('ProductCode,Description\n'))).toThrow(/no contiene/);
    expect(open(Buffer.from([0x50, 0xf1, 0x0a]))).toThrow(/UTF-8/);
  });
});
