import { applyDecorators, HttpCode, SetMetadata } from '@nestjs/common';
import { ApiBody, ApiOperation, ApiQuery, ApiResponse, ApiSecurity } from '@nestjs/swagger';
import { errorResponseSchema } from '@traceproduct/contracts';
import type { Permission } from '@traceproduct/domain';
import { z } from 'zod';

export const ACCESS = 'traceproduct:access';
export type Access = 'public' | 'session' | Permission;

type JsonSchema = Record<string, unknown>;
const jsonSchema = (schema: z.ZodType, io: 'input' | 'output'): JsonSchema => {
  const { $schema: _ignored, ...rest } = z.toJSONSchema(schema, {
    target: 'openapi-3.0',
    io,
    unrepresentable: 'any',
  }) as JsonSchema;
  return rest;
};

const errorTexts: Record<number, string> = {
  400: 'Formato incorrecto.',
  401: 'Falta una sesión válida (extensión del contrato).',
  403: 'El perfil no permite la operación (extensión del contrato).',
  404: 'Recurso inexistente en el espacio de trabajo.',
  409: 'Conflicto de versión o de contenido.',
  413: 'El archivo supera el tamaño permitido (extensión del contrato).',
  422: 'Regla funcional no cumplida.',
};

export interface EndpointOptions {
  summary: string;
  /** Required on purpose: a route cannot be left open by omission. */
  access: Access;
  status?: 200 | 201 | 202 | 204;
  body?: z.ZodType;
  multipart?: z.ZodObject;
  query?: z.ZodObject;
  response?: z.ZodType;
  /** For responses that are files. */
  produces?: string[];
  errors?: (400 | 404 | 409 | 413 | 422)[];
  /** Marks routes the specification does not list. */
  extension?: boolean;
}

/** Declares access, status and OpenAPI from the same Zod schemas that validate requests. */
export function Endpoint(options: EndpointOptions): MethodDecorator {
  const { access, status = 200, body, query, response, multipart } = options;
  const errors = new Set<number>([...(options.errors ?? []), ...(body || query ? [400] : [])]);
  if (access !== 'public') errors.add(401);
  if (access !== 'public' && access !== 'session') errors.add(403);

  const decorators: MethodDecorator[] = [
    SetMetadata(ACCESS, access),
    HttpCode(status),
    ApiOperation({
      summary: options.summary,
      ...(options.extension
        ? { description: 'Extensión del contrato del PDF; ver docs/api-contract.md.' }
        : {}),
    }),
    ApiResponse({
      status,
      description: 'Correcto.',
      ...(response
        ? { content: { 'application/json': { schema: jsonSchema(response, 'output') } } }
        : options.produces
          ? {
              content: Object.fromEntries(
                options.produces.map((type) => [
                  type,
                  { schema: { type: 'string', format: 'binary' } },
                ]),
              ),
            }
          : {}),
    }),
    ...[...errors].sort().map((code) =>
      ApiResponse({
        status: code,
        description: errorTexts[code]!,
        content: { 'application/json': { schema: jsonSchema(errorResponseSchema, 'output') } },
      }),
    ),
  ];
  if (access !== 'public') decorators.push(ApiSecurity('session'));
  if (body) decorators.push(ApiBody({ schema: jsonSchema(body, 'input') }));
  if (multipart) {
    const schema = jsonSchema(multipart, 'input');
    decorators.push(
      ApiBody({
        required: true,
        content: {
          'multipart/form-data': {
            schema: {
              type: 'object',
              properties: {
                file: { type: 'string', format: 'binary' },
                ...(schema['properties'] as object | undefined),
              },
              required: ['file', ...((schema['required'] as string[] | undefined) ?? [])],
            },
          },
        },
      } as Parameters<typeof ApiBody>[0]),
    );
  }
  if (query) {
    const { properties = {}, required = [] } = jsonSchema(query, 'input') as {
      properties?: Record<string, JsonSchema>;
      required?: string[];
    };
    for (const [name, schema] of Object.entries(properties)) {
      decorators.push(ApiQuery({ name, required: required.includes(name), schema }));
    }
  }
  return applyDecorators(...decorators);
}
