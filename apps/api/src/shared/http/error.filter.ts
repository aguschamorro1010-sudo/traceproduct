import { Catch, HttpException, type ArgumentsHost, type ExceptionFilter } from '@nestjs/common';
import type { ErrorResponse } from '@traceproduct/contracts';
import { DomainError, type DomainErrorKind } from '@traceproduct/domain';
import type { Response } from 'express';
import { log } from '../log.js';

const statusByKind: Record<DomainErrorKind, number> = {
  bad_request: 400,
  unauthenticated: 401,
  forbidden: 403,
  not_found: 404,
  conflict: 409,
  rule: 422,
};

const frameworkErrors: Record<number, [code: string, message: string]> = {
  400: ['invalid_request', 'La solicitud no tiene un formato válido.'],
  404: ['route_not_found', 'La ruta no existe.'],
  413: ['payload_too_large', 'El contenido supera el tamaño permitido.'],
};

@Catch()
export class ErrorFilter implements ExceptionFilter {
  catch(error: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>();
    const requestId = String(response.getHeader('X-Request-Id') ?? '');
    const { status, body } = this.describe(error);
    if (status >= 500) {
      log('traceproduct-api', 'http.unhandled_error', {
        requestId,
        error: error instanceof Error ? error.stack : String(error),
      });
    }
    if (response.headersSent) {
      response.end();
      return;
    }
    response.status(status).json({ error: { ...body, requestId } } satisfies ErrorResponse);
  }

  private describe(error: unknown): {
    status: number;
    body: Omit<ErrorResponse['error'], 'requestId'>;
  } {
    if (error instanceof DomainError) {
      return {
        status: statusByKind[error.kind],
        body: {
          code: error.code,
          message: error.message,
          ...(error.details === undefined ? {} : { details: error.details }),
        },
      };
    }
    // body-parser and multer errors carry a numeric status without being Nest exceptions.
    const status =
      error instanceof HttpException
        ? error.getStatus()
        : Number((error as { status?: unknown } | null)?.status);
    const known = frameworkErrors[status];
    if (known) return { status, body: { code: known[0], message: known[1] } };
    if (status >= 400 && status < 500) {
      return { status, body: { code: 'invalid_request', message: 'La solicitud no es válida.' } };
    }
    return {
      status: 500,
      body: { code: 'internal_error', message: 'Ocurrió un error interno. Inténtalo de nuevo.' },
    };
  }
}
