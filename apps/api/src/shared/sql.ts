import { conflict } from '@traceproduct/domain';

/** Collects positional parameters while a statement is assembled. */
export class Parameters {
  readonly values: unknown[] = [];
  add(value: unknown): string {
    this.values.push(value);
    return `$${this.values.length}`;
  }
}

export const likePattern = (text: string): string => `%${text.replace(/[\\%_]/g, '\\$&')}%`;

/** Turns a unique constraint violation into a functional conflict. */
export async function rejectDuplicates<T>(
  work: Promise<T>,
  constraint: string,
  code: string,
  message: string,
): Promise<T> {
  try {
    return await work;
  } catch (error) {
    const failure = error as { code?: string; constraint?: string };
    if (failure.code === '23505' && failure.constraint === constraint) {
      throw conflict(code, message);
    }
    throw error;
  }
}
