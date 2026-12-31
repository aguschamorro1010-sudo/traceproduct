import { normalizeSku, ruleViolation } from '@traceproduct/domain';

export interface ProductData {
  sku: string;
  name: string;
  description: string;
  categoryId: string;
  manufacturingCountry: string | null;
}

/** Applies the product rules before anything is stored. */
export class ProductEntity {
  private constructor(readonly data: ProductData) {}

  static create(input: ProductData): ProductEntity {
    const name = input.name.trim();
    if (!name) throw ruleViolation('name_required', 'El producto necesita un nombre.');
    return new ProductEntity({ ...input, name, sku: normalizeSku(input.sku) });
  }

  change(patch: { [K in keyof ProductData]?: ProductData[K] | undefined }): ProductEntity {
    const defined = Object.fromEntries(
      Object.entries(patch).filter(([, value]) => value !== undefined),
    );
    return ProductEntity.create({ ...this.data, ...defined });
  }
}
