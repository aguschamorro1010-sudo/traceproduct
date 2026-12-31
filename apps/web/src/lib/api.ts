import type { ErrorResponse } from '@traceproduct/contracts';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
  }
}

/** The request never got an answer: offline, or the server is unreachable. */
export class ConnectionError extends Error {
  constructor() {
    super('No hay conexión con TraceProduct. Comprueba tu red e inténtalo de nuevo.');
  }
}

interface Options {
  method?: string;
  json?: unknown;
  form?: FormData;
  headers?: Record<string, string>;
}

export async function api<T>(path: string, options: Options = {}): Promise<T> {
  const { json, form, headers } = options;
  let response: Response;
  try {
    response = await fetch(`/api/v1${path}`, {
      method: options.method ?? (json !== undefined || form ? 'POST' : 'GET'),
      headers: { ...(json !== undefined && { 'Content-Type': 'application/json' }), ...headers },
      body: json !== undefined ? JSON.stringify(json) : form,
    });
  } catch {
    throw new ConnectionError();
  }
  if (response.status === 204) return undefined as T;
  const body: unknown = await response.json().catch(() => null);
  if (response.ok) return body as T;
  const error = (body as ErrorResponse | null)?.error;
  // Without our error format the answer came from the proxy, so the API is unreachable.
  if (!error) throw new ConnectionError();
  throw new ApiError(response.status, error.code, error.message, error.details);
}

export const messageOf = (error: unknown): string =>
  error instanceof Error ? error.message : 'Ocurrió un error inesperado.';

/** Validation messages of a 400 answer, by field. */
export function fieldErrors(error: unknown): { path: string; message: string }[] {
  if (!(error instanceof ApiError) || error.status !== 400) return [];
  return (
    (error.details as { fields?: { path: string; message: string }[] } | undefined)?.fields ?? []
  );
}
