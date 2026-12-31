import { notFound } from '@traceproduct/domain';
import { readProductImage, storeProductImage, type ObjectStorage } from '@traceproduct/storage';
import type { Actor } from '../../../shared/actor.js';
import type { ActivityLog } from '../../activity/domain/activity-log.js';
import type { ProductRepository } from '../domain/product.repository.js';

export class ProductMedia {
  constructor(
    private readonly products: ProductRepository,
    private readonly storage: ObjectStorage,
    private readonly activity: ActivityLog,
  ) {}

  async replace(actor: Actor, id: string, image: Uint8Array) {
    const product = await this.products.find(actor.workspaceId, id);
    if (!product) throw notFound('product');
    const reference = await storeProductImage(this.storage, actor.workspaceId, image);
    await this.products.setImage(actor.workspaceId, id, reference);
    await this.activity.record(actor, {
      event: 'product.image_changed',
      entityType: 'product',
      entityId: id,
      details: { name: product.name },
    });
    return (await this.products.find(actor.workspaceId, id))!;
  }

  async read(workspaceId: string, id: string, width: number): Promise<Buffer> {
    const reference = await this.products.imageReference(workspaceId, id);
    const image = reference && (await readProductImage(this.storage, reference, width));
    if (!image) throw notFound('image');
    return image;
  }
}
