export const roles = [
  'admin',
  'product_manager',
  'materials_lead',
  'reviewer',
  'integration_operator',
  'consumer',
] as const;
export type Role = (typeof roles)[number];

export const permissions = [
  'workspace:read',
  'workspace:manage',
  'product:write',
  'material:write',
  'document:write',
  'passport:edit',
  'passport:review',
  'passport:publish',
  'import:run',
  'integration:manage',
  'export:run',
] as const;
export type Permission = (typeof permissions)[number];

const grants: Record<Role, readonly Permission[]> = {
  admin: permissions,
  product_manager: [
    'workspace:read',
    'product:write',
    'document:write',
    'passport:edit',
    'import:run',
    'export:run',
  ],
  materials_lead: ['workspace:read', 'material:write', 'document:write', 'passport:edit'],
  reviewer: ['workspace:read', 'passport:review', 'passport:publish', 'export:run'],
  integration_operator: ['workspace:read', 'import:run', 'integration:manage', 'export:run'],
  // Consumers use the public portal, which needs no session.
  consumer: [],
};

export const can = (role: Role, permission: Permission): boolean =>
  grants[role].includes(permission);

export const permissionsOf = (role: Role): readonly Permission[] => grants[role];
