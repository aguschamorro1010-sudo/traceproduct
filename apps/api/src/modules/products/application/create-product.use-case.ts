import type { ProductDetail } from '@traceproduct/contracts';
import type { TransactionRunner } from '@traceproduct/database';
import { ruleViolation } from '@traceproduct/domain';
import type { Actor } from '../../../shared/actor.js';
import type { ActivityLog } from '../../activity/domain/activity-log.js';
import { ProductEntity, type ProductData } from '../domain/product.js';
import type { ProductRepository } from '../domain/product.repository.js';

export class CreateProduct {
  constructor(
    private readonly products: ProductRepository,
    private readonly activity: ActivityLog,
    private readonly transactions: TransactionRunner,
  ) {}

  execute(actor: Actor, input: ProductData): Promise<ProductDetail> {
    return this.transactions.run(async () => {
      const product = ProductEntity.create(input);
      await requireCategory(this.products, input.categoryId);
      const id = await this.products.insert(actor.workspaceId, product);
      await this.activity.record(actor, {
        event: 'product.created',
        entityType: 'product',
        entityId: id,
        details: { name: product.data.name, sku: product.data.sku },
      });
      return (await this.products.find(actor.workspaceId, id))!;
    });
  }
}

export async function requireCategory(products: ProductRepository, id: string): Promise<void> {
  if (!(await products.categories()).some((category) => category.id === id)) {
    throw ruleViolation('unknown_category', 'La categoría no existe.');
  }
}
