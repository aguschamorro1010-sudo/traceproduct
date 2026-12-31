import { permissions, roles } from '@traceproduct/domain';
import { z } from 'zod';
import { idSchema, pageOf, pageQuerySchema, timestampSchema } from './common.js';

export const demoAccountSchema = z.object({
  id: idSchema,
  name: z.string(),
  role: z.enum(roles),
  workspaceName: z.string(),
});
export type DemoAccount = z.infer<typeof demoAccountSchema>;
export const createSessionSchema = z.object({ accountId: idSchema });

export const sessionSchema = z.object({
  name: z.string(),
  reference: z.string(),
  role: z.enum(roles),
  permissions: z.array(z.enum(permissions)),
  workspace: z.object({
    id: idSchema,
    name: z.string(),
    country: z.string(),
    defaultLocale: z.string(),
  }),
});
export type Session = z.infer<typeof sessionSchema>;

export const createWorkspaceSchema = z.object({
  name: z.string().trim().min(2, 'Escribe el nombre de la empresa.').max(120),
  country: z.string().length(2, 'Selecciona un país.'),
  adminName: z.string().trim().min(2, 'Escribe tu nombre.').max(120),
});

export const activityQuerySchema = pageQuerySchema.extend({ entityId: idSchema.optional() });
export const activityEventSchema = z.object({
  id: z.string(),
  event: z.string().meta({ example: 'passport.published' }),
  entityType: z.string(),
  entityId: idSchema,
  version: z.number().int().nullable(),
  actorReference: z.string(),
  actorName: z.string().nullable(),
  details: z.record(z.string(), z.unknown()),
  occurredAt: timestampSchema,
});
export type ActivityEvent = z.infer<typeof activityEventSchema>;
export const activityPageSchema = pageOf(activityEventSchema);

export const overviewSchema = z.object({
  products: z.number().int(),
  published: z.number().int(),
  drafts: z.number().int(),
  inReview: z.number().int(),
  approved: z.number().int(),
  viewsLast30Days: z.number().int(),
  pendingJobs: z.number().int(),
});
export type Overview = z.infer<typeof overviewSchema>;

export const viewsQuerySchema = z.object({
  days: z.coerce.number().int().min(7).max(90).default(30),
});
export const viewsSchema = z.object({
  days: z.array(z.object({ day: z.string(), qr: z.number().int(), link: z.number().int() })),
  locales: z.array(z.object({ locale: z.string(), views: z.number().int() })),
  top: z.array(
    z.object({
      passportId: idSchema,
      reference: z.string(),
      productName: z.string(),
      views: z.number().int(),
    }),
  ),
});
export type Views = z.infer<typeof viewsSchema>;

export const planCodes = ['starter', 'business', 'enterprise'] as const;
export const subscriptionInputSchema = z.object({ planCode: z.enum(planCodes) });
export const subscriptionSchema = z.object({
  planCode: z.enum(planCodes),
  usage: z.object({
    products: z.number().int(),
    published: z.number().int(),
    users: z.number().int(),
    importedRows: z.number().int(),
  }),
  plans: z.array(
    z.object({
      code: z.enum(planCodes),
      name: z.string(),
      audience: z.string(),
      features: z.array(z.string()),
      limits: z.object({
        products: z.number().int().nullable(),
        published: z.number().int().nullable(),
        users: z.number().int().nullable(),
        importedRows: z.number().int().nullable(),
      }),
    }),
  ),
});
export type Subscription = z.infer<typeof subscriptionSchema>;
