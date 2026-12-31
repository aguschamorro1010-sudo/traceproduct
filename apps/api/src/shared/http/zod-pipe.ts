import type { PipeTransform } from '@nestjs/common';
import { DomainError } from '@traceproduct/domain';
import { z } from 'zod';

export class ZodPipe<T extends z.ZodType> implements PipeTransform<unknown, z.output<T>> {
  constructor(private readonly schema: T) {}

  transform(value: unknown): z.output<T> {
    const result = this.schema.safeParse(value ?? {});
    if (result.success) return result.data;
    throw new DomainError('bad_request', 'invalid_request', 'Revisa los datos enviados.', {
      fields: result.error.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      })),
    });
  }
}

export const idPipe = new ZodPipe(z.uuid('El identificador no es válido.'));
