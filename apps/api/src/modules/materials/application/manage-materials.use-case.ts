import type { Material, Supplier } from '@traceproduct/contracts';
import type { TransactionRunner } from '@traceproduct/database';
import { notFound, ruleViolation } from '@traceproduct/domain';
import type { Actor } from '../../../shared/actor.js';
import type { ActivityLog } from '../../activity/domain/activity-log.js';
import type {
  MaterialData,
  MaterialRepository,
  SupplierData,
} from '../domain/material.repository.js';

export class ManageMaterials {
  constructor(
    private readonly materials: MaterialRepository,
    private readonly activity: ActivityLog,
    private readonly transactions: TransactionRunner,
  ) {}

  saveMaterial(actor: Actor, data: MaterialData, id?: string): Promise<Material> {
    return this.transactions.run(async () => {
      if (data.supplierId) {
        const suppliers = await this.materials.listSuppliers(actor.workspaceId);
        if (!suppliers.some((supplier) => supplier.id === data.supplierId)) {
          throw ruleViolation('unknown_supplier', 'El proveedor no existe en la empresa.');
        }
      }
      const saved = await this.materials.saveMaterial(actor.workspaceId, data, id);
      if (!saved) throw notFound('material');
      await this.activity.record(actor, {
        event: id ? 'material.updated' : 'material.created',
        entityType: 'material',
        entityId: saved,
        details: { name: data.name },
      });
      const all = await this.materials.listMaterials(actor.workspaceId);
      return all.find((material) => material.id === saved)!;
    });
  }

  saveSupplier(actor: Actor, data: SupplierData, id?: string): Promise<Supplier> {
    return this.transactions.run(async () => {
      const saved = await this.materials.saveSupplier(actor.workspaceId, data, id);
      if (!saved) throw notFound('supplier');
      await this.activity.record(actor, {
        event: id ? 'supplier.updated' : 'supplier.created',
        entityType: 'supplier',
        entityId: saved,
        details: { name: data.name },
      });
      return { id: saved, ...data };
    });
  }
}
