import type { Material, Supplier } from '@traceproduct/contracts';

export interface MaterialData {
  name: string;
  originCountry: string | null;
  supplierId: string | null;
}
export interface SupplierData {
  name: string;
  country: string;
  contactEmail: string | null;
}

export interface MaterialRepository {
  listMaterials(workspaceId: string): Promise<Material[]>;
  /** With an id it updates; it returns null when that id is not in the workspace. */
  saveMaterial(workspaceId: string, data: MaterialData, id?: string): Promise<string | null>;
  findOrCreateMaterial(workspaceId: string, name: string): Promise<string>;
  listSuppliers(workspaceId: string): Promise<Supplier[]>;
  saveSupplier(workspaceId: string, data: SupplierData, id?: string): Promise<string | null>;
}
export const MATERIAL_REPOSITORY = Symbol('MaterialRepository');
