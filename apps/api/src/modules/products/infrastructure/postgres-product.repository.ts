import type {
  Category,
  CompositionItem,
  Page,
  Product,
  ProductDetail,
  ProductQuery,
} from '@traceproduct/contracts';
import type { Database } from '@traceproduct/database';
import { Percentage, type CompositionEntry, type PassportStatus } from '@traceproduct/domain';
import { likePattern, Parameters, rejectDuplicates } from '../../../shared/sql.js';
import type { ProductEntity } from '../domain/product.js';
import { productImageUrl } from '../domain/product-image-url.js';
import type { ProductRepository } from '../domain/product.repository.js';

interface ProductRow {
  id: string;
  sku: string;
  name: string;
  description: string;
  category_id: string;
  category_name: string;
  manufacturing_country: string | null;
  image_reference: string | null;
  created_at: Date;
  updated_at: Date;
  passport_id: string | null;
  public_reference: string;
  passport_status: PassportStatus;
  version_number: number;
  published_version: number | null;
}

// The passport shown for a product is the one for the whole product, not for a batch.
const FROM = `FROM products p
  JOIN categories c ON c.id = p.category_id
  LEFT JOIN passports ps
    ON ps.product_id = p.id AND ps.variant_id IS NULL AND ps.batch_id IS NULL
  LEFT JOIN LATERAL (
    SELECT status, version_number FROM passport_versions
    WHERE passport_id = ps.id ORDER BY version_number DESC LIMIT 1) latest ON true
  LEFT JOIN passport_versions current ON current.id = ps.current_version_id`;

const COLUMNS = `p.*, c.name AS category_name, ps.id AS passport_id, ps.public_reference,
  latest.status AS passport_status, latest.version_number,
  current.version_number AS published_version`;

const ORDER = {
  updated_desc: 'p.updated_at DESC, p.id',
  name_asc: 'p.name, p.id',
  name_desc: 'p.name DESC, p.id',
  sku_asc: 'p.sku',
} as const;

const toProduct = (row: ProductRow): Product => ({
  id: row.id,
  sku: row.sku,
  name: row.name,
  description: row.description,
  categoryId: row.category_id,
  categoryName: row.category_name,
  manufacturingCountry: row.manufacturing_country,
  imageUrl: productImageUrl(row.id, row.image_reference),
  passport: row.passport_id
    ? {
        id: row.passport_id,
        reference: row.public_reference,
        status: row.passport_status,
        versionNumber: row.version_number,
        publishedVersion: row.published_version,
      }
    : null,
  createdAt: row.created_at.toISOString(),
  updatedAt: row.updated_at.toISOString(),
});

const uniqueSku = <T>(work: Promise<T>) =>
  rejectDuplicates(
    work,
    'products_workspace_id_sku_key',
    'sku_taken',
    'Ya existe un producto con ese SKU en la empresa.',
  );

export class PostgresProductRepository implements ProductRepository {
  constructor(private readonly database: Database) {}

  async list(workspaceId: string, query: ProductQuery): Promise<Page<Product>> {
    const parameters = new Parameters();
    const filters = [`p.workspace_id = ${parameters.add(workspaceId)}`];
    if (query.search) {
      const pattern = parameters.add(likePattern(query.search));
      filters.push(`(p.name ILIKE ${pattern} OR p.sku ILIKE ${pattern})`);
    }
    if (query.categoryId) filters.push(`p.category_id = ${parameters.add(query.categoryId)}`);
    if (query.passportStatus === 'none') filters.push('ps.id IS NULL');
    else if (query.passportStatus) {
      filters.push(`latest.status = ${parameters.add(query.passportStatus)}`);
    }
    const where = `WHERE ${filters.join(' AND ')}`;
    const total = await this.database.one<{ count: number }>(
      `SELECT count(*)::int AS count ${FROM} ${where}`,
      parameters.values,
    );
    const limit = parameters.add(query.pageSize);
    const offset = parameters.add((query.page - 1) * query.pageSize);
    const rows = await this.database.query<ProductRow>(
      `SELECT ${COLUMNS} ${FROM} ${where}
       ORDER BY ${ORDER[query.sort]} LIMIT ${limit} OFFSET ${offset}`,
      parameters.values,
    );
    return {
      items: rows.map(toProduct),
      total: total!.count,
      page: query.page,
      pageSize: query.pageSize,
    };
  }

  async find(workspaceId: string, id: string): Promise<ProductDetail | null> {
    const row = await this.database.one<ProductRow>(
      `SELECT ${COLUMNS} ${FROM} WHERE p.workspace_id = $1 AND p.id = $2`,
      [workspaceId, id],
    );
    if (!row) return null;
    const variants = await this.database.query<ProductDetail['variants'][number]>(
      `SELECT v.id, v.color, v.size, v.variant_sku AS "variantSku",
         coalesce(json_agg(json_build_object('id', b.id, 'batchNumber', b.batch_number)
           ORDER BY b.batch_number) FILTER (WHERE b.id IS NOT NULL), '[]') AS batches
       FROM variants v LEFT JOIN batches b ON b.variant_id = v.id
       WHERE v.product_id = $1 GROUP BY v.id ORDER BY v.variant_sku`,
      [id],
    );
    return { ...toProduct(row), variants, materials: await this.composition(workspaceId, id) };
  }

  async findIdBySku(workspaceId: string, sku: string): Promise<string | null> {
    const row = await this.database.one<{ id: string }>(
      'SELECT id FROM products WHERE workspace_id = $1 AND sku = $2',
      [workspaceId, sku],
    );
    return row?.id ?? null;
  }

  async insert(workspaceId: string, { data }: ProductEntity): Promise<string> {
    const row = await uniqueSku(
      this.database.one<{ id: string }>(
        `INSERT INTO products
           (workspace_id, sku, name, description, category_id, manufacturing_country)
         VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
        [
          workspaceId,
          data.sku,
          data.name,
          data.description,
          data.categoryId,
          data.manufacturingCountry,
        ],
      ),
    );
    return row!.id;
  }

  async update(workspaceId: string, id: string, { data }: ProductEntity): Promise<void> {
    await uniqueSku(
      this.database.query(
        `UPDATE products SET sku = $3, name = $4, description = $5, category_id = $6,
           manufacturing_country = $7, updated_at = now()
         WHERE workspace_id = $1 AND id = $2`,
        [
          workspaceId,
          id,
          data.sku,
          data.name,
          data.description,
          data.categoryId,
          data.manufacturingCountry,
        ],
      ),
    );
  }

  async composition(workspaceId: string, id: string): Promise<CompositionItem[]> {
    const rows = await this.database.query<{
      material_id: string;
      name: string;
      percentage: string;
      component: string;
      origin_country: string | null;
      supplier_name: string | null;
    }>(
      `SELECT pm.material_id, m.name, pm.percentage, pm.component, m.origin_country,
         s.name AS supplier_name
       FROM product_materials pm JOIN materials m ON m.id = pm.material_id
       LEFT JOIN suppliers s ON s.id = m.supplier_id
       WHERE pm.workspace_id = $1 AND pm.product_id = $2
       ORDER BY pm.component, pm.percentage DESC, m.name`,
      [workspaceId, id],
    );
    return rows.map((row) => ({
      materialId: row.material_id,
      name: row.name,
      percentage: Percentage.parse(row.percentage).toString(),
      component: row.component,
      originCountry: row.origin_country,
      supplierName: row.supplier_name,
    }));
  }

  async replaceComposition(
    workspaceId: string,
    id: string,
    entries: readonly CompositionEntry[],
  ): Promise<void> {
    await this.database.query(
      'DELETE FROM product_materials WHERE workspace_id = $1 AND product_id = $2',
      [workspaceId, id],
    );
    for (const entry of entries) {
      await this.database.query(
        `INSERT INTO product_materials
           (product_id, material_id, workspace_id, percentage, component)
         VALUES ($1, $2, $3, $4, $5)`,
        [id, entry.materialId, workspaceId, entry.percentage, entry.component.trim()],
      );
    }
  }

  async addVariant(
    productId: string,
    variant: { color: string; size: string; variantSku: string },
  ): Promise<string> {
    const row = await rejectDuplicates(
      this.database.one<{ id: string }>(
        `INSERT INTO variants (product_id, color, size, variant_sku)
         VALUES ($1, $2, $3, $4) RETURNING id`,
        [productId, variant.color, variant.size, variant.variantSku],
      ),
      'variants_product_id_variant_sku_key',
      'variant_sku_taken',
      'El producto ya tiene una variante con ese SKU.',
    );
    return row!.id;
  }

  async ensureBatch(productId: string, sku: string, batchNumber: string): Promise<void> {
    await this.database.query(
      `WITH added AS (
         INSERT INTO variants (product_id, color, size, variant_sku)
         VALUES ($1, 'Único', 'Única', $2)
         ON CONFLICT (product_id, variant_sku) DO UPDATE SET variant_sku = EXCLUDED.variant_sku
         RETURNING id)
       INSERT INTO batches (variant_id, batch_number) SELECT id, $3 FROM added
       ON CONFLICT (variant_id, batch_number) DO NOTHING`,
      [productId, sku, batchNumber],
    );
  }

  async setImage(workspaceId: string, id: string, reference: string): Promise<void> {
    await this.database.query(
      `UPDATE products SET image_reference = $3, updated_at = now()
       WHERE workspace_id = $1 AND id = $2`,
      [workspaceId, id, reference],
    );
  }

  async imageReference(workspaceId: string, id: string): Promise<string | null> {
    const row = await this.database.one<{ image_reference: string | null }>(
      'SELECT image_reference FROM products WHERE workspace_id = $1 AND id = $2',
      [workspaceId, id],
    );
    return row?.image_reference ?? null;
  }

  categories(): Promise<Category[]> {
    return this.database.query<Category>('SELECT id, code, name FROM categories ORDER BY name');
  }
}
