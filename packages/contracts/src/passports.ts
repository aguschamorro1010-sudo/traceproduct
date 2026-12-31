import {
  locales,
  passportStatuses,
  templateSections,
  type PassportTemplate,
} from '@traceproduct/domain';
import { z } from 'zod';
import { idSchema, pageOf, pageQuerySchema, timestampSchema } from './common.js';

const contentSchema = z
  .record(z.string(), z.unknown())
  .meta({ description: 'Valores por clave de campo, según la plantilla de la versión.' });

export const createPassportSchema = z.object({
  productId: idSchema,
  variantId: idSchema.nullable().default(null),
  batchId: idSchema.nullable().default(null),
});

export const saveDraftSchema = z.object({
  expectedRevision: z.number().int().min(1).meta({
    description: 'Revisión leída por el cliente. Si ya no es la vigente, la respuesta es 409.',
  }),
  content: contentSchema,
  publicFields: z.array(z.string().max(100)).max(100),
  fieldSources: z
    .record(z.string().max(100), z.string().max(300))
    .meta({ description: 'Fuente declarada de cada dato.' }),
});
export type SaveDraftInput = z.infer<typeof saveDraftSchema>;

export const requestChangesSchema = z.object({
  note: z.string().trim().min(3, 'Explica qué debe cambiar.').max(1000),
});

export const passportVersionSchema = z.object({
  versionNumber: z.number().int(),
  status: z.enum(passportStatuses),
  revision: z.number().int(),
  schemaVersion: z.string(),
  content: contentSchema,
  publicFields: z.array(z.string()),
  fieldSources: z.record(z.string(), z.string()),
  reviewNote: z.string().nullable(),
  reviewedBy: z.string().nullable(),
  updatedBy: z.string(),
  publishedAt: timestampSchema.nullable(),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
});
export type PassportVersion = z.infer<typeof passportVersionSchema>;

const issueSchema = z.object({
  field: z.string(),
  section: z.enum(templateSections),
  code: z.string(),
  message: z.string(),
  index: z.number().int().optional(),
});
export const validationSchema = z.object({
  invalid: z.array(issueSchema),
  missing: z.array(issueSchema),
  progress: z.object({ completed: z.number().int(), total: z.number().int() }),
});

export const draftResultSchema = z.object({
  version: passportVersionSchema,
  validation: validationSchema,
});
export type DraftResult = z.infer<typeof draftResultSchema>;

export const passportDetailSchema = draftResultSchema.extend({
  id: idSchema,
  reference: z.string(),
  product: z.object({
    id: idSchema,
    name: z.string(),
    sku: z.string(),
    imageUrl: z.string().nullable(),
  }),
  variantId: idSchema.nullable(),
  batchId: idSchema.nullable(),
  published: z.object({ versionNumber: z.number().int(), publishedAt: timestampSchema }).nullable(),
  publicUrl: z.string().nullable(),
  template: z.custom<PassportTemplate>().meta({ type: 'object' }),
});
export type PassportDetail = z.infer<typeof passportDetailSchema>;

export const passportQuerySchema = pageQuerySchema.extend({
  search: z.string().trim().max(100).optional(),
  status: z.enum(passportStatuses).optional(),
});
export type PassportQuery = z.infer<typeof passportQuerySchema>;

export const passportSummarySchema = z.object({
  id: idSchema,
  reference: z.string(),
  productName: z.string(),
  sku: z.string(),
  status: z.enum(passportStatuses),
  versionNumber: z.number().int(),
  publishedVersion: z.number().int().nullable(),
  updatedAt: timestampSchema,
});
export type PassportSummary = z.infer<typeof passportSummarySchema>;
export const passportPageSchema = pageOf(passportSummarySchema);

export const versionSummarySchema = passportVersionSchema.pick({
  versionNumber: true,
  status: true,
  schemaVersion: true,
  reviewedBy: true,
  updatedBy: true,
  publishedAt: true,
  updatedAt: true,
});
export type VersionSummary = z.infer<typeof versionSummarySchema>;

const localizedTextSchema = z.partialRecord(z.enum(locales), z.string());

export const publicPassportSchema = z.object({
  reference: z.string().meta({ example: 'TP-000124' }),
  product: z.object({ name: z.string(), brand: z.string() }),
  materials: z.array(z.object({ name: z.string(), percentage: z.number(), component: z.string() })),
  manufacturingCountry: z.string().nullable(),
  version: z.number().int(),
  publishedAt: timestampSchema,
  defaultLocale: z.string(),
  image: z.object({ url: z.string(), widths: z.array(z.number().int()) }).nullable(),
  details: z.array(
    z.object({
      key: z.string(),
      section: z.string(),
      value: z.union([z.string(), localizedTextSchema]),
    }),
  ),
  suppliers: z.array(z.object({ name: z.string(), country: z.string() })),
  documents: z.array(z.object({ title: z.string(), kind: z.string(), url: z.string() })),
  legalNotice: z.string(),
});
export type PublicPassport = z.infer<typeof publicPassportSchema>;

export const recordViewSchema = z.object({
  source: z.enum(['qr', 'link']),
  locale: z.enum(locales),
});
