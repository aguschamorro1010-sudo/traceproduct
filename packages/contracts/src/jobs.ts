import { z } from 'zod';
import { idSchema, pageOf, pageQuerySchema, timestampSchema } from './common.js';

export const importStatuses = ['queued', 'processing', 'completed', 'failed'] as const;
export const jobStatuses = ['queued', 'processing', 'waiting', 'completed', 'failed'] as const;
export const jobTypes = ['erp_sync', 'qr_batch', 'export'] as const;
export const simulationModes = ['healthy', 'flaky', 'timeout', 'down'] as const;
export type SimulationMode = (typeof simulationModes)[number];

export const acceptedJobSchema = z.object({
  jobId: idSchema,
  status: z
    .enum(jobStatuses)
    .meta({ description: '«queued» al aceptarlo; el estado registrado si se repite la clave.' }),
});
export type AcceptedJob = z.infer<typeof acceptedJobSchema>;

export const importJobSchema = z.object({
  id: idSchema,
  fileName: z.string(),
  status: z.enum(importStatuses),
  totalRows: z.number().int().nullable(),
  processedRows: z.number().int(),
  createdRows: z.number().int(),
  updatedRows: z.number().int(),
  failedRows: z.number().int(),
  attempts: z.number().int(),
  lastError: z.string().nullable(),
  createdBy: z.string(),
  createdAt: timestampSchema,
  finishedAt: timestampSchema.nullable(),
});
export type ImportJob = z.infer<typeof importJobSchema>;

export const importRowQuerySchema = pageQuerySchema.extend({
  outcome: z.enum(['created', 'updated', 'rejected']).optional(),
});
export const importRowSchema = z.object({
  rowNumber: z.number().int(),
  outcome: z.enum(['created', 'updated', 'rejected']),
  sku: z.string().nullable(),
  reason: z.string().nullable(),
  raw: z.record(z.string(), z.string()),
});
export type ImportRow = z.infer<typeof importRowSchema>;
export const importRowPageSchema = pageOf(importRowSchema);

export const exportInputSchema = z.object({ format: z.enum(['products_csv', 'passports_json']) });

export const jobSchema = z.object({
  id: idSchema,
  type: z.enum(jobTypes),
  status: z.enum(jobStatuses),
  processedItems: z.number().int(),
  failedItems: z.number().int(),
  attempts: z.number().int(),
  nextAttemptAt: timestampSchema.nullable(),
  lastError: z.string().nullable(),
  resultName: z.string().nullable(),
  createdBy: z.string(),
  createdAt: timestampSchema,
  finishedAt: timestampSchema.nullable(),
});
export type Job = z.infer<typeof jobSchema>;

export const integrationSchema = z.object({
  system: z.string(),
  simulationMode: z.enum(simulationModes),
  circuitState: z.enum(['closed', 'open', 'half_open']),
  consecutiveFailures: z.number().int(),
  nextAttemptAt: timestampSchema.nullable(),
  lastSuccessAt: timestampSchema.nullable(),
  lastError: z.string().nullable(),
});
export type Integration = z.infer<typeof integrationSchema>;
export const integrationPatchSchema = z.object({ simulationMode: z.enum(simulationModes) });

export const operationsSchema = z.object({
  jobs: z.object({
    active: z.number().int(),
    completed: z.number().int(),
    failed: z.number().int(),
  }),
  averageImportMs: z.number().nullable(),
  averageSyncMs: z.number().nullable(),
  http: z.object({
    requests: z.number().int(),
    p50Ms: z.number().nullable(),
    p95Ms: z.number().nullable(),
  }),
});
export type Operations = z.infer<typeof operationsSchema>;
