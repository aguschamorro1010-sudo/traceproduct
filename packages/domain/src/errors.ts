export type DomainErrorKind =
  'bad_request' | 'unauthenticated' | 'forbidden' | 'not_found' | 'conflict' | 'rule';

/** Error with a stable code. The HTTP layer maps `kind` to a status code. */
export class DomainError extends Error {
  constructor(
    readonly kind: DomainErrorKind,
    readonly code: string,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = 'DomainError';
  }
}

export const notFound = (entity: string) =>
  new DomainError('not_found', `${entity}_not_found`, `No se encontró el recurso (${entity}).`);

export const ruleViolation = (code: string, message: string, details?: unknown) =>
  new DomainError('rule', code, message, details);

export const conflict = (code: string, message: string, details?: unknown) =>
  new DomainError('conflict', code, message, details);

/** A temporary failure. Workers retry it; anything else fails the job at once. */
export class TransientError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = 'TransientError';
  }
}
