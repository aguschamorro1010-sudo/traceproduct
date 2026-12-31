import { Controller, Get, Inject, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { overviewSchema, viewsQuerySchema, viewsSchema } from '@traceproduct/contracts';
import type { z } from 'zod';
import type { SessionContext } from '../../../shared/actor.js';
import { Endpoint } from '../../../shared/http/endpoint.js';
import { CurrentSession } from '../../../shared/http/session.guard.js';
import { ZodPipe } from '../../../shared/http/zod-pipe.js';
import { ANALYTICS_READER, type AnalyticsReader } from '../domain/analytics.reader.js';

@ApiTags('analytics')
@Controller('analytics')
export class AnalyticsController {
  constructor(@Inject(ANALYTICS_READER) private readonly analytics: AnalyticsReader) {}

  @Get('overview')
  @Endpoint({
    summary: 'Indicadores del inicio.',
    access: 'workspace:read',
    response: overviewSchema,
    extension: true,
  })
  overview(@CurrentSession() session: SessionContext) {
    return this.analytics.overview(session.workspaceId);
  }

  @Get('views')
  @Endpoint({
    summary: 'Consultas del portal por día, idioma y pasaporte.',
    access: 'workspace:read',
    query: viewsQuerySchema,
    response: viewsSchema,
    extension: true,
  })
  views(
    @CurrentSession() session: SessionContext,
    @Query(new ZodPipe(viewsQuerySchema)) query: z.output<typeof viewsQuerySchema>,
  ) {
    return this.analytics.views(session.workspaceId, query.days);
  }
}
