import type { TransactionRunner } from '@traceproduct/database';
import {
  isCountryCode,
  normalizeSku,
  parseCompositionText,
  ruleViolation,
  validateComposition,
} from '@traceproduct/domain';
import type { MaterialRepository } from '../../materials/domain/material.repository.js';
import { ProductEntity } from '../../products/domain/product.js';
import type { ProductRepository } from '../../products/domain/product.repository.js';
import { readField } from '../domain/product-source.js';

const MAIN_COMPONENT = 'Principal';

/** Creates or updates a product from an external record. Shared by CSV files and the ERP. */
export class ProductIntake {
  constructor(
    private readonly products: ProductRepository,
    private readonly materials: MaterialRepository,
    private readonly transactions: TransactionRunner,
  ) {}

  /**
   * An empty cell never erases data. `afterSave` runs in the same transaction, so the product
   * and the record of having processed it cannot diverge.
   */
  save(
    workspaceId: string,
    raw: Record<string, string>,
    afterSave: (result: {
      outcome: 'created' | 'updated';
      productId: string;
      sku: string;
    }) => Promise<void>,
  ): Promise<void> {
    return this.transactions.run(async () => {
      const code = readField(raw, 'sku');
      if (!code) throw ruleViolation('sku_required', 'Falta el SKU (ProductCode).');
      const sku = normalizeSku(code);
      const name = readField(raw, 'name');
      if (!name) throw ruleViolation('name_required', 'Falta el nombre (Description).');
      if (name.length > 200) {
        throw ruleViolation('name_too_long', 'El nombre supera los 200 caracteres.');
      }
      const country = readField(raw, 'manufacturingCountry').toUpperCase();
      if (country && !isCountryCode(country)) {
        throw ruleViolation('invalid_country', `El país «${country}» no es un código ISO válido.`);
      }
      const categoryCode = readField(raw, 'category');
      const categories = await this.products.categories();
      const category = categories.find(({ code: known }) => known === (categoryCode || 'other'));
      if (!category) {
        throw ruleViolation('unknown_category', `La categoría «${categoryCode}» no existe.`);
      }
      const shares = parseCompositionText(readField(raw, 'material'));

      const existingId = await this.products.findIdBySku(workspaceId, sku);
      let productId: string;
      if (existingId) {
        const current = (await this.products.find(workspaceId, existingId))!;
        productId = existingId;
        await this.products.update(
          workspaceId,
          existingId,
          ProductEntity.create(current).change({
            name,
            ...(country && { manufacturingCountry: country }),
            ...(categoryCode && { categoryId: category.id }),
          }),
        );
      } else {
        productId = await this.products.insert(
          workspaceId,
          ProductEntity.create({
            sku,
            name,
            description: '',
            categoryId: category.id,
            manufacturingCountry: country || null,
          }),
        );
      }

      if (shares.length > 0) {
        const composition = [];
        for (const share of shares) {
          composition.push({
            materialId: await this.materials.findOrCreateMaterial(workspaceId, share.name),
            percentage: share.percentage,
            component: MAIN_COMPONENT,
          });
        }
        const [issue] = validateComposition(composition);
        if (issue) throw ruleViolation(issue.code, issue.message);
        await this.products.replaceComposition(workspaceId, productId, composition);
      }
      const batchNumber = readField(raw, 'batchNumber').slice(0, 64);
      if (batchNumber) await this.products.ensureBatch(productId, sku, batchNumber);
      await afterSave({ outcome: existingId ? 'updated' : 'created', productId, sku });
    });
  }
}
