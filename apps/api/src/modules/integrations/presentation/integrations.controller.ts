import { Body, Controller, Get, Inject, Param, Patch, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  acceptedJobSchema,
  exportInputSchema,
  integrationPatchSchema,
  integrationSchema,
  jobSchema,
  listOf,
} from '@traceproduct/contracts';
import { DomainError, notFound } from '@traceproduct/domain';
import type { ObjectStorage } from '@traceproduct/storage';
import type { z } from 'zod';
import type { SessionContext } from '../../../shared/actor.js';
import { Endpoint } from '../../../shared/http/endpoint.js';
import { CurrentSession } from '../../../shared/http/session.guard.js';
import { idPipe, ZodPipe } from '../../../shared/http/zod-pipe.js';
import { STORAGE } from '../../../shared/tokens.js';
import { downloadOf } from '../../documents/presentation/documents.controller.js';
import { ERP_SYSTEM } from '../application/process-job.use-case.js';
import { StartJob } from '../application/start-job.use-case.js';
import {
  CONNECTION_REPOSITORY,
  JOB_REPOSITORY,
  type ConnectionRepository,
  type JobRepository,
} from '../domain/job.repository.js';

@ApiTags('integrations')
@Controller()
export class IntegrationsController {
  constructor(
    @Inject(CONNECTION_REPOSITORY) private readonly connections: ConnectionRepository,
    @Inject(JOB_REPOSITORY) private readonly jobs: JobRepository,
    @Inject(StartJob) private readonly startJob: StartJob,
    @Inject(STORAGE) private readonly storage: ObjectStorage,
  ) {}

  @Get('integrations')
  @Endpoint({
    summary: 'Consultar conexiones y el estado de su circuito.',
    access: 'workspace:read',
    response: listOf(integrationSchema),
    extension: true,
  })
  async list(@CurrentSession() session: SessionContext) {
    return { items: await this.connections.list(session.workspaceId) };
  }

  @Patch('integrations/demo-erp')
  @Endpoint({
    summary: 'Elegir el comportamiento del ERP simulado.',
    access: 'integration:manage',
    body: integrationPatchSchema,
    response: listOf(integrationSchema),
    errors: [404],
    extension: true,
  })
  async setMode(
    @CurrentSession() session: SessionContext,
    @Body(new ZodPipe(integrationPatchSchema)) body: z.output<typeof integrationPatchSchema>,
  ) {
    if (!(await this.connections.setMode(session.workspaceId, ERP_SYSTEM, body.simulationMode))) {
      throw notFound('integration');
    }
    return this.list(session);
  }

  @Post('integrations/demo-erp/syncs')
  @Endpoint({
    summary: 'Sincronizar productos desde el ERP simulado.',
    access: 'integration:manage',
    status: 202,
    response: acceptedJobSchema,
    errors: [409],
    extension: true,
  })
  synchronise(@CurrentSession() session: SessionContext) {
    return this.startJob.execute(session, 'erp_sync');
  }

  @Post('exports')
  @Endpoint({
    summary: 'Exportar productos o pasaportes publicados.',
    access: 'export:run',
    status: 202,
    body: exportInputSchema,
    response: acceptedJobSchema,
    extension: true,
  })
  export(
    @CurrentSession() session: SessionContext,
    @Body(new ZodPipe(exportInputSchema)) body: z.output<typeof exportInputSchema>,
  ) {
    return this.startJob.execute(session, 'export', body);
  }

  @Post('qr-batches')
  @Endpoint({
    summary: 'Generar un ZIP con los QR de todos los pasaportes publicados.',
    access: 'export:run',
    status: 202,
    response: acceptedJobSchema,
    extension: true,
  })
  renderCodes(@CurrentSession() session: SessionContext) {
    return this.startJob.execute(session, 'qr_batch');
  }

  @Get('jobs')
  @Endpoint({
    summary: 'Listar trabajos recientes.',
    access: 'workspace:read',
    response: listOf(jobSchema),
    extension: true,
  })
  async listJobs(@CurrentSession() session: SessionContext) {
    return { items: await this.jobs.list(session.workspaceId) };
  }

  @Get('jobs/:id')
  @Endpoint({
    summary: 'Consultar un trabajo.',
    access: 'workspace:read',
    response: jobSchema,
    errors: [400, 404],
    extension: true,
  })
  async findJob(@CurrentSession() session: SessionContext, @Param('id', idPipe) id: string) {
    const job = await this.jobs.find(session.workspaceId, id);
    if (!job) throw notFound('job');
    return job;
  }

  @Post('jobs/:id/retry')
  @Endpoint({
    summary: 'Reintentar un trabajo fallido.',
    access: 'export:run',
    status: 202,
    response: acceptedJobSchema,
    errors: [400, 404, 422],
    extension: true,
  })
  async retry(@CurrentSession() session: SessionContext, @Param('id', idPipe) id: string) {
    const job = await this.findJob(session, id);
    if (job.type === 'erp_sync' && !session.permissions.includes('integration:manage')) {
      throw new DomainError('forbidden', 'forbidden', 'Tu perfil no permite esta operación.');
    }
    return this.startJob.retry(session, id);
  }

  @Get('jobs/:id/result')
  @Endpoint({
    summary: 'Descargar el archivo generado.',
    access: 'export:run',
    produces: ['application/octet-stream'],
    errors: [400, 404],
    extension: true,
  })
  async result(@CurrentSession() session: SessionContext, @Param('id', idPipe) id: string) {
    const file = await this.jobs.resultFile(session.workspaceId, id);
    const content = file && (await this.storage.get(file.key));
    if (!content) throw notFound('result');
    return downloadOf(content, file.type, file.name);
  }
}
