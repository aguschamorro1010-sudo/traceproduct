import { countryCodes } from '@traceproduct/domain';
import { z } from 'zod';

export const legalNotice =
  'Contenido de demostración con datos ficticios. No constituye una certificación de cumplimiento del Reglamento (UE) 2024/1781 ni de otras normas.';

export const idSchema = z.uuid();
export const timestampSchema = z.iso.datetime({ offset: true });
export const countrySchema = z
  .string()
  .refine((value) => countryCodes.includes(value), 'Selecciona un país válido.')
  .meta({ description: 'ISO 3166-1 alpha-2', example: 'PT' });

export const pageQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(100_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export const pageOf = <T extends z.ZodType>(item: T) =>
  z.object({
    items: z.array(item),
    total: z.number().int(),
    page: z.number().int(),
    pageSize: z.number().int(),
  });

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export const listOf = <T extends z.ZodType>(item: T) => z.object({ items: z.array(item) });

export const errorResponseSchema = z.object({
  error: z.object({
    code: z.string().meta({ description: 'Código estable para programas.' }),
    message: z.string().meta({ description: 'Texto para personas.' }),
    details: z.unknown().optional(),
    requestId: z.string(),
  }),
});
export type ErrorResponse = z.infer<typeof errorResponseSchema>;
