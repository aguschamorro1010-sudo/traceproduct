import { passportStatuses } from '@traceproduct/domain';
import { z } from 'zod';
import { countrySchema, idSchema, pageOf, pageQuerySchema, timestampSchema } from './common.js';

const name = z.string().trim().min(1, 'Escribe un nombre.').max(200);

export const productInputSchema = z.object({
  sku: z.string().trim().min(2, 'Escribe un SKU de al menos 2 caracteres.').max(64),
  name,
  description: z.string().trim().max(2000).default(''),
  categoryId: z.uuid('Selecciona una categoría.'),
  manufacturingCountry: countrySchema.nullable().default(null),
});
export type ProductInput = z.input<typeof productInputSchema>;

export const productPatchSchema = z
  .object({
    sku: productInputSchema.shape.sku,
    name,
    description: z.string().trim().max(2000),
    categoryId: idSchema,
    manufacturingCountry: countrySchema.nullable(),
  })
  .partial()
  .refine((patch) => Object.keys(patch).length > 0, 'Indica al menos un cambio.');

export const passportFilterValues = ['none', ...passportStatuses] as const;
export const productSortValues = ['updated_desc', 'name_asc', 'name_desc', 'sku_asc'] as const;

export const productQuerySchema = pageQuerySchema.extend({
  search: z.string().trim().max(100).optional(),
  categoryId: idSchema.optional(),
  passportStatus: z.enum(passportFilterValues).optional(),
  sort: z.enum(productSortValues).default('updated_desc'),
});
export type ProductQuery = z.infer<typeof productQuerySchema>;

export const productSchema = z.object({
  id: idSchema,
  sku: z.string(),
  name: z.string(),
  description: z.string(),
  categoryId: idSchema,
  categoryName: z.string(),
  manufacturingCountry: z.string().nullable(),
  imageUrl: z.string().nullable(),
  passport: z
    .object({
      id: idSchema,
      reference: z.string(),
      status: z.enum(passportStatuses).meta({ description: 'Estado de la versión más reciente.' }),
      versionNumber: z.number().int(),
      publishedVersion: z.number().int().nullable(),
    })
    .nullable(),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
});
export type Product = z.infer<typeof productSchema>;
export const productPageSchema = pageOf(productSchema);

export const compositionItemSchema = z.object({
  materialId: idSchema,
  name: z.string(),
  percentage: z.string().meta({ description: 'Decimal exacto como texto.', example: '80' }),
  component: z.string(),
  originCountry: z.string().nullable(),
  supplierName: z.string().nullable(),
});
export type CompositionItem = z.infer<typeof compositionItemSchema>;

export const variantInputSchema = z.object({
  color: z.string().trim().min(1, 'Escribe un color.').max(60),
  size: z.string().trim().min(1, 'Escribe una talla.').max(30),
  variantSku: z.string().trim().min(2, 'Escribe un SKU de variante.').max(64),
});

export const productDetailSchema = productSchema.extend({
  variants: z.array(
    z.object({
      id: idSchema,
      color: z.string(),
      size: z.string(),
      variantSku: z.string(),
      batches: z.array(z.object({ id: idSchema, batchNumber: z.string() })),
    }),
  ),
  materials: z.array(compositionItemSchema),
});
export type ProductDetail = z.infer<typeof productDetailSchema>;

export const categorySchema = z.object({ id: idSchema, code: z.string(), name: z.string() });
export type Category = z.infer<typeof categorySchema>;

export const supplierInputSchema = z.object({
  name,
  country: countrySchema,
  contactEmail: z.email('Escribe un correo válido.').nullable().default(null),
});
export const supplierSchema = z.object({
  id: idSchema,
  name: z.string(),
  country: z.string(),
  contactEmail: z.string().nullable(),
});
export type Supplier = z.infer<typeof supplierSchema>;

export const materialInputSchema = z.object({
  name,
  originCountry: countrySchema.nullable().default(null),
  supplierId: idSchema.nullable().default(null),
});
export const materialSchema = z.object({
  id: idSchema,
  name: z.string(),
  originCountry: z.string().nullable(),
  supplierId: idSchema.nullable(),
  supplierName: z.string().nullable(),
  productCount: z.number().int(),
});
export type Material = z.infer<typeof materialSchema>;

export const documentKinds = ['certificate', 'test_report', 'care_guide', 'other'] as const;
export const documentInputSchema = z.object({
  title: name,
  kind: z.enum(documentKinds),
});
export const documentSchema = z.object({
  id: idSchema,
  title: z.string(),
  kind: z.enum(documentKinds),
  fileName: z.string(),
  contentType: z.string(),
  sizeBytes: z.number().int(),
  passportCount: z.number().int(),
  createdBy: z.string(),
  createdAt: timestampSchema,
});
export type ProductDocument = z.infer<typeof documentSchema>;
