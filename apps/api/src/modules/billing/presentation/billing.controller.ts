import { Body, Controller, Get, Inject, Put } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { subscriptionInputSchema, subscriptionSchema } from '@traceproduct/contracts';
import type { z } from 'zod';
import type { SessionContext } from '../../../shared/actor.js';
import { Endpoint } from '../../../shared/http/endpoint.js';
import { CurrentSession } from '../../../shared/http/session.guard.js';
import { ZodPipe } from '../../../shared/http/zod-pipe.js';
import { plans } from '../domain/plans.js';
import {
  SUBSCRIPTION_REPOSITORY,
  type SubscriptionRepository,
} from '../domain/subscription.repository.js';

@ApiTags('workspace')
@Controller('subscription')
export class BillingController {
  constructor(
    @Inject(SUBSCRIPTION_REPOSITORY) private readonly subscriptions: SubscriptionRepository,
  ) {}

  @Get()
  @Endpoint({
    summary: 'Consultar plan de demostración y consumo.',
    access: 'workspace:read',
    response: subscriptionSchema,
    extension: true,
  })
  async find(@CurrentSession() session: SessionContext) {
    return { ...(await this.subscriptions.find(session.workspaceId)), plans };
  }

  @Put()
  @Endpoint({
    summary: 'Cambiar de plan de demostración. No genera cobros.',
    access: 'workspace:manage',
    body: subscriptionInputSchema,
    response: subscriptionSchema,
    extension: true,
  })
  async change(
    @CurrentSession() session: SessionContext,
    @Body(new ZodPipe(subscriptionInputSchema)) body: z.output<typeof subscriptionInputSchema>,
  ) {
    await this.subscriptions.change(session.workspaceId, body.planCode);
    return this.find(session);
  }
}
