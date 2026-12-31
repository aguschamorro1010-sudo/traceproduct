import type { Role } from '@traceproduct/domain';

export const roleLabels: Record<Role, string> = {
  admin: 'Administrador',
  product_manager: 'Gestor de productos',
  materials_lead: 'Responsable de materiales',
  reviewer: 'Revisor',
  integration_operator: 'Operador de integración',
  consumer: 'Consumidor',
};

export const documentKindLabels = {
  certificate: 'Certificado',
  test_report: 'Informe de ensayo',
  care_guide: 'Guía de cuidado',
  other: 'Otro',
} as const;

export const sectionLabels = {
  identity: 'Identidad',
  characteristics: 'Características',
  materials: 'Materiales',
  manufacturing: 'Fabricación',
  suppliers: 'Proveedores',
  documents: 'Documentos',
  care: 'Cuidado',
  repair: 'Reparación',
  endOfLife: 'Fin de vida',
} as const;

export const eventLabels: Record<string, string> = {
  'passport.draft_created': 'creó un borrador de',
  'passport.draft_updated': 'editó el borrador de',
  'passport.review_requested': 'solicitó revisión de',
  'passport.changes_requested': 'solicitó cambios en',
  'passport.approved': 'aprobó',
  'passport.published': 'publicó',
  'passport.archived': 'archivó',
  'product.created': 'creó el producto',
  'product.updated': 'modificó el producto',
  'product.image_changed': 'cambió la imagen de',
  'material.created': 'creó el material',
  'material.updated': 'modificó el material',
  'supplier.created': 'creó el proveedor',
  'supplier.updated': 'modificó el proveedor',
  'document.uploaded': 'subió el documento',
  'import.requested': 'inició la importación',
  'import.retried': 'reanudó una importación',
  'integration.sync_requested': 'inició una sincronización con el ERP',
  'qr.batch_requested': 'generó un lote de códigos QR',
  'export.requested': 'solicitó una exportación',
};

export const jobTypeLabels = {
  erp_sync: 'Sincronización con el ERP',
  qr_batch: 'Lote de códigos QR',
  export: 'Exportación',
} as const;
