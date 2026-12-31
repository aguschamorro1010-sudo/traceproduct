import { Controller, Get, Inject, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { activityPageSchema, activityQuerySchema } from '@traceproduct/contracts';
import type { z } from 'zod';
import type { SessionContext } from '../../../shared/actor.js';
import { Endpoint } from '../../../shared/http/endpoint.js';
import { CurrentSession } from '../../../shared/http/session.guard.js';
import { ZodPipe } from '../../../shared/http/zod-pipe.js';
import { ACTIVITY_LOG, type ActivityLog } from '../domain/activity-log.js';

@ApiTags('activity')
@Controller('activity')
export class ActivityController {
  constructor(@Inject(ACTIVITY_LOG) private readonly activity: ActivityLog) {}

  @Get()
  @Endpoint({
    summary: 'Consultar el historial de actividad.',
    access: 'workspace:read',
    query: activityQuerySchema,
    response: activityPageSchema,
    extension: true,
  })
  list(
    @CurrentSession() session: SessionContext,
    @Query(new ZodPipe(activityQuerySchema)) query: z.output<typeof activityQuerySchema>,
  ) {
    return this.activity.list(session.workspaceId, query);
  }
}
