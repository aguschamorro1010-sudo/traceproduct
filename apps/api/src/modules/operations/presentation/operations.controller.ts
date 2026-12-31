import { Controller, Get, HttpException, Inject } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { operationsSchema } from '@traceproduct/contracts';
import { Database } from '@traceproduct/database';
import { z } from 'zod';
import type { SessionContext } from '../../../shared/actor.js';
import { Endpoint } from '../../../shared/http/endpoint.js';
import { RequestMetrics } from '../../../shared/http/request-metrics.js';
import { CurrentSession } from '../../../shared/http/session.guard.js';

const healthSchema = z.object({ status: z.literal('ok') });

@ApiTags('operations')
@Controller()
export class OperationsController {
  constructor(
    @Inject(Database) private readonly database: Database,
    @Inject(RequestMetrics) private readonly metrics: RequestMetrics,
  ) {}

  @Get('health/live')
  @Endpoint({
    summary: 'El proceso responde.',
    access: 'public',
    response: healthSchema,
    extension: true,
  })
  live() {
    return { status: 'ok' };
  }

  @Get('health/ready')
  @Endpoint({
    summary: 'La base de datos responde.',
    access: 'public',
    response: healthSchema,
    extension: true,
  })
  async ready() {
    try {
      await this.database.query('SELECT 1');
      return { status: 'ok' };
    } catch {
      throw new HttpException('Database unavailable', 503);
    }
  }

  @Get('operations')
  @Endpoint({
    summary: 'Panel operativo: trabajos de los últimos 30 días y latencia de este proceso.',
    access: 'workspace:read',
    response: operationsSchema,
    extension: true,
  })
  async overview(@CurrentSession() session: SessionContext) {
    const row = await this.database.one<{
      active: number;
      completed: number;
      failed: number;
      average_import: number | null;
      average_sync: number | null;
    }>(
      `WITH jobs AS (
         SELECT 'import' AS type, status, finished_at - started_at AS duration FROM import_jobs
         WHERE workspace_id = $1 AND created_at > now() - interval '30 days'
         UNION ALL
         SELECT type, status, finished_at - created_at FROM integration_jobs
         WHERE workspace_id = $1 AND created_at > now() - interval '30 days')
       SELECT count(*) FILTER (WHERE status IN ('queued', 'processing', 'waiting'))::int AS active,
         count(*) FILTER (WHERE status = 'completed')::int AS completed,
         count(*) FILTER (WHERE status = 'failed')::int AS failed,
         round(extract(epoch FROM avg(duration)
           FILTER (WHERE type = 'import' AND status = 'completed')) * 1000)::float8 AS average_import,
         round(extract(epoch FROM avg(duration)
           FILTER (WHERE type = 'erp_sync' AND status = 'completed')) * 1000)::float8 AS average_sync
       FROM jobs`,
      [session.workspaceId],
    );
    const { average_import, average_sync, ...jobs } = row!;
    return {
      jobs,
      averageImportMs: average_import,
      averageSyncMs: average_sync,
      http: this.metrics.snapshot(),
    };
  }
}
