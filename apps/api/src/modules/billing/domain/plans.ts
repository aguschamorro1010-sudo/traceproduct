import type { Subscription } from '@traceproduct/contracts';

/**
 * Demonstration limits: they are shown next to usage and never block an operation. There are
 * no prices because the specification leaves them to be validated with customers.
 */
export const plans: Subscription['plans'] = [
  {
    code: 'starter',
    name: 'Starter',
    audience: 'Marcas pequeñas',
    features: ['Catálogo', 'Pasaportes', 'Códigos QR'],
    limits: { products: 50, published: 25, users: 3, importedRows: 100 },
  },
  {
    code: 'business',
    name: 'Business',
    audience: 'Fabricantes',
    features: ['Todo lo de Starter', 'Importaciones', 'Revisión', 'Analítica'],
    limits: { products: 1000, published: 500, users: 20, importedRows: 5000 },
  },
  {
    code: 'enterprise',
    name: 'Enterprise',
    audience: 'Grupos con varias unidades',
    features: ['Todo lo de Business', 'Integraciones', 'Varias unidades', 'Soporte comercial'],
    limits: { products: null, published: null, users: null, importedRows: null },
  },
];
