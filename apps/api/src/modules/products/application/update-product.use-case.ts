import type { ProductDetail } from '@traceproduct/contracts';
import type { TransactionRunner } from '@traceproduct/database';
import { notFound } from '@traceproduct/domain';
import type { Actor } from '../../../shared/actor.js';
import type { ActivityLog } from '../../activity/domain/activity-log.js';
import { ProductEntity, type ProductData } from '../domain/product.js';
import type { ProductRepository } from '../domain/product.repository.js';
import { requireCategory } from './create-product.use-case.js';

export type ProductPatch = { [K in keyof ProductData]?: ProductData[K] | undefined };

export class UpdateProduct {
  constructor(
    private readonly products: ProductRepository,
    private readonly activity: ActivityLog,
    private readonly transactions: TransactionRunner,
  ) {}

  execute(actor: Actor, id: string, patch: ProductPatch): Promise<ProductDetail> {
    return this.transactions.run(async () => {
      const current = await this.products.find(actor.workspaceId, id);
      if (!current) throw notFound('product');
      if (patch.categoryId) await requireCategory(this.products, patch.categoryId);
      const product = ProductEntity.create(current).change(patch);
      await this.products.update(actor.workspaceId, id, product);
      await this.activity.record(actor, {
        event: 'product.updated',
        entityType: 'product',
        entityId: id,
        details: { name: product.data.name, fields: Object.keys(patch) },
      });
      return (await this.products.find(actor.workspaceId, id))!;
    });
  }
}
