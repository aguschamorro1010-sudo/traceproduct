import { setTimeout as delay } from 'node:timers/promises';
import type { SimulationMode } from '@traceproduct/contracts';
import { TransientError } from '@traceproduct/domain';
import type { ProductPage, ProductSource } from '../../imports/domain/product-source.js';

const PAGE_SIZE = 5;

const catalogue = (
  [
    ['ERP-TS-01', 'Camiseta Taller', 'tshirts', 'Algodón 95%; Elastano 5%', 'PT', 'E26-01'],
    ['ERP-TS-02', 'Camiseta Oficio', 'tshirts', 'Algodón orgánico 100%', 'PT', 'E26-01'],
    ['ERP-CA-01', 'Camisa Oficio', 'shirts', 'Lino 100%', 'PT', 'E26-02'],
    ['ERP-CA-02', 'Camisa Imprenta', 'shirts', 'Algodón 100%', 'ES', 'E26-02'],
    ['ERP-PU-01', 'Jersey Telar', 'knitwear', 'Lana 100%', 'ES', 'E26-03'],
    ['ERP-PU-02', 'Jersey Hilo', 'knitwear', 'Lana 50%; Algodón 50%', 'ES', 'E26-03'],
    ['ERP-PA-01', 'Pantalón Banco', 'trousers', 'Algodón 98%; Elastano 2%', 'PT', 'E26-04'],
    ['ERP-PA-02', 'Pantalón Dique', 'trousers', 'Lino 60%; Algodón 30%', 'PT', 'E26-04'],
    ['ERP-AC-01', 'Bufanda Telar', 'accessories', 'Lana 100%', 'ES', 'E26-05'],
    ['ERP-AC-02', 'Bolsa Oficio', 'accessories', 'Algodón orgánico 100%', 'PT', 'E26-05'],
  ] as const
).map(([ProductCode, Description, Category, Material, CountryOfOrigin, BatchNumber]) => ({
  ProductCode,
  Description,
  Category,
  Material,
  CountryOfOrigin,
  BatchNumber,
}));

/**
 * Simulated ERP with fictional products; one has a wrong composition on purpose.
 *  healthy  always answers
 *  flaky    the first two attempts of a job fail
 *  timeout  never answers, so the call hits its time limit
 *  down     refuses every call
 */
export class DemoErpProductSource implements ProductSource {
  constructor(
    private readonly mode: SimulationMode,
    private readonly attempt: number,
    private readonly timeoutMs: number,
  ) {}

  async fetchProducts(cursor = '0'): Promise<ProductPage> {
    if (this.mode === 'down') {
      throw new TransientError('El ERP rechazó la conexión (503 simulado).');
    }
    if (this.mode === 'flaky' && this.attempt <= 2) {
      throw new TransientError('El ERP interrumpió la respuesta (fallo temporal simulado).');
    }
    await this.respond(this.mode === 'timeout' ? this.timeoutMs * 10 : 40);
    const start = Number(cursor);
    const end = start + PAGE_SIZE;
    return {
      items: catalogue.slice(start, end).map((raw, i) => ({ position: start + i + 1, raw })),
      total: catalogue.length,
      ...(end < catalogue.length ? { nextCursor: String(end) } : {}),
    };
  }

  private async respond(latencyMs: number): Promise<void> {
    try {
      await delay(latencyMs, undefined, { signal: AbortSignal.timeout(this.timeoutMs) });
    } catch (error) {
      throw new TransientError(`El ERP no respondió en ${this.timeoutMs} ms.`, { cause: error });
    }
  }
}
