import type {
  Category,
  CompositionItem,
  Page,
  Product,
  ProductDetail,
  ProductQuery,
} from '@traceproduct/contracts';
import type { CompositionEntry } from '@traceproduct/domain';
import type { ProductEntity } from './product.js';

/** Every method takes the workspace: there is no way to read a product without one. */
export interface ProductRepository {
  list(workspaceId: string, query: ProductQuery): Promise<Page<Product>>;
  find(workspaceId: string, id: string): Promise<ProductDetail | null>;
  findIdBySku(workspaceId: string, sku: string): Promise<string | null>;
  /** Throws a `sku_taken` conflict when another product of the workspace has the SKU. */
  insert(workspaceId: string, product: ProductEntity): Promise<string>;
  update(workspaceId: string, id: string, product: ProductEntity): Promise<void>;
  composition(workspaceId: string, id: string): Promise<CompositionItem[]>;
  replaceComposition(
    workspaceId: string,
    id: string,
    entries: readonly CompositionEntry[],
  ): Promise<void>;
  addVariant(
    productId: string,
    variant: { color: string; size: string; variantSku: string },
  ): Promise<string>;
  /** Registers a batch on the product's generic variant, creating both if needed. */
  ensureBatch(productId: string, sku: string, batchNumber: string): Promise<void>;
  setImage(workspaceId: string, id: string, reference: string): Promise<void>;
  imageReference(workspaceId: string, id: string): Promise<string | null>;
  categories(): Promise<Category[]>;
}
export const PRODUCT_REPOSITORY = Symbol('ProductRepository');
