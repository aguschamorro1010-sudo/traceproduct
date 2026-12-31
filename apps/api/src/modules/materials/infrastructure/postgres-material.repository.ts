import type { Material, Supplier } from '@traceproduct/contracts';
import type { Database } from '@traceproduct/database';
import { rejectDuplicates } from '../../../shared/sql.js';
import type {
  MaterialData,
  MaterialRepository,
  SupplierData,
} from '../domain/material.repository.js';

export class PostgresMaterialRepository implements MaterialRepository {
  constructor(private readonly database: Database) {}

  listMaterials(workspaceId: string): Promise<Material[]> {
    return this.database.query<Material>(
      `SELECT m.id, m.name, m.origin_country AS "originCountry", m.supplier_id AS "supplierId",
         s.name AS "supplierName",
         (SELECT count(DISTINCT product_id)::int FROM product_materials
          WHERE material_id = m.id) AS "productCount"
       FROM materials m LEFT JOIN suppliers s ON s.id = m.supplier_id
       WHERE m.workspace_id = $1 ORDER BY m.name`,
      [workspaceId],
    );
  }

  async saveMaterial(workspaceId: string, data: MaterialData, id?: string): Promise<string | null> {
    const values = [workspaceId, data.name, data.originCountry, data.supplierId];
    const row = await rejectDuplicates(
      id
        ? this.database.one<{ id: string }>(
            `UPDATE materials SET name = $2, origin_country = $3, supplier_id = $4
             WHERE workspace_id = $1 AND id = $5 RETURNING id`,
            [...values, id],
          )
        : this.database.one<{ id: string }>(
            `INSERT INTO materials (workspace_id, name, origin_country, supplier_id)
             VALUES ($1, $2, $3, $4) RETURNING id`,
            values,
          ),
      'materials_name_key',
      'material_exists',
      'Ya existe un material con ese nombre.',
    );
    return row?.id ?? null;
  }

  async findOrCreateMaterial(workspaceId: string, name: string): Promise<string> {
    // The update changes nothing; it makes RETURNING also yield a row that already existed.
    const row = await this.database.one<{ id: string }>(
      `INSERT INTO materials (workspace_id, name) VALUES ($1, $2)
       ON CONFLICT (workspace_id, lower(name)) DO UPDATE SET name = materials.name RETURNING id`,
      [workspaceId, name],
    );
    return row!.id;
  }

  listSuppliers(workspaceId: string): Promise<Supplier[]> {
    return this.database.query<Supplier>(
      `SELECT id, name, country, contact_email AS "contactEmail"
       FROM suppliers WHERE workspace_id = $1 ORDER BY name`,
      [workspaceId],
    );
  }

  async saveSupplier(workspaceId: string, data: SupplierData, id?: string): Promise<string | null> {
    const values = [workspaceId, data.name, data.country, data.contactEmail];
    const row = await rejectDuplicates(
      id
        ? this.database.one<{ id: string }>(
            `UPDATE suppliers SET name = $2, country = $3, contact_email = $4
             WHERE workspace_id = $1 AND id = $5 RETURNING id`,
            [...values, id],
          )
        : this.database.one<{ id: string }>(
            `INSERT INTO suppliers (workspace_id, name, country, contact_email)
             VALUES ($1, $2, $3, $4) RETURNING id`,
            values,
          ),
      'suppliers_name_key',
      'supplier_exists',
      'Ya existe un proveedor con ese nombre.',
    );
    return row?.id ?? null;
  }
}
