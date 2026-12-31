import { Controller, Get, Headers, Inject, Param, Post, Query, UploadedFile } from '@nestjs/common';
import { ApiHeader, ApiTags } from '@nestjs/swagger';
import {
  acceptedJobSchema,
  importJobSchema,
  importRowPageSchema,
  importRowQuerySchema,
  listOf,
} from '@traceproduct/contracts';
import { notFound } from '@traceproduct/domain';
import { z } from 'zod';
import type { SessionContext } from '../../../shared/actor.js';
import { Endpoint } from '../../../shared/http/endpoint.js';
import { CurrentSession } from '../../../shared/http/session.guard.js';
import { AcceptFile, requireFile, type UploadedFileData } from '../../../shared/http/upload.js';
import { idPipe, ZodPipe } from '../../../shared/http/zod-pipe.js';
import { StartImport } from '../application/start-import.use-case.js';
import { IMPORT_REPOSITORY, type ImportRepository } from '../domain/import.repository.js';

@ApiTags('imports')
@Controller('imports')
export class ImportsController {
  constructor(
    @Inject(IMPORT_REPOSITORY) private readonly imports: ImportRepository,
    @Inject(StartImport) private readonly startImport: StartImport,
  ) {}

  @Post()
  @AcceptFile(5 * 1024 * 1024)
  @ApiHeader({
    name: 'Idempotency-Key',
    required: true,
    description: 'Repetirla con el mismo archivo devuelve el trabajo registrado; con otro, 409.',
    example: 'import-2026-001',
  })
  @Endpoint({
    summary: 'Importar un CSV de productos en segundo plano (hasta 5 MB).',
    access: 'import:run',
    status: 202,
    multipart: z.object({}),
    response: acceptedJobSchema,
    errors: [400, 409, 413],
  })
  create(
    @CurrentSession() session: SessionContext,
    @Headers('idempotency-key') key: string | undefined,
    @UploadedFile() file: UploadedFileData | undefined,
  ) {
    const { buffer, originalname } = requireFile(file);
    return this.startImport.execute(session, key, { name: originalname, content: buffer });
  }

  @Get()
  @Endpoint({
    summary: 'Listar importaciones recientes.',
    access: 'workspace:read',
    response: listOf(importJobSchema),
    extension: true,
  })
  async list(@CurrentSession() session: SessionContext) {
    return { items: await this.imports.list(session.workspaceId) };
  }

  @Get(':id')
  @Endpoint({
    summary: 'Consultar el progreso de una importación.',
    access: 'workspace:read',
    response: importJobSchema,
    errors: [400, 404],
    extension: true,
  })
  async find(@CurrentSession() session: SessionContext, @Param('id', idPipe) id: string) {
    const job = await this.imports.find(session.workspaceId, id);
    if (!job) throw notFound('import');
    return job;
  }

  @Get(':id/rows')
  @Endpoint({
    summary: 'Consultar filas procesadas y motivos de rechazo.',
    access: 'workspace:read',
    query: importRowQuerySchema,
    response: importRowPageSchema,
    errors: [404],
    extension: true,
  })
  rows(
    @CurrentSession() session: SessionContext,
    @Param('id', idPipe) id: string,
    @Query(new ZodPipe(importRowQuerySchema)) query: z.output<typeof importRowQuerySchema>,
  ) {
    return this.imports.rows(session.workspaceId, id, query);
  }

  @Post(':id/retry')
  @Endpoint({
    summary: 'Reanudar una importación fallida.',
    access: 'import:run',
    status: 202,
    response: acceptedJobSchema,
    errors: [400, 404, 422],
    extension: true,
  })
  retry(@CurrentSession() session: SessionContext, @Param('id', idPipe) id: string) {
    return this.startImport.retry(session, id);
  }
}
