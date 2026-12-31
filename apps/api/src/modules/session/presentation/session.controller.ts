import { Body, Controller, Delete, Get, Inject, Post, Res } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { Configuration } from '@traceproduct/configuration';
import {
  createSessionSchema,
  createWorkspaceSchema,
  demoAccountSchema,
  listOf,
  sessionSchema,
  type Session,
} from '@traceproduct/contracts';
import { DomainError } from '@traceproduct/domain';
import type { Response } from 'express';
import type { z } from 'zod';
import type { SessionContext } from '../../../shared/actor.js';
import { Endpoint } from '../../../shared/http/endpoint.js';
import { CurrentSession, SESSION_COOKIE } from '../../../shared/http/session.guard.js';
import { ZodPipe } from '../../../shared/http/zod-pipe.js';
import { CONFIGURATION, SESSION_SERVICE } from '../../../shared/tokens.js';
import type { DemoSessionService } from '../domain/session.service.js';
import { SESSION_SECONDS } from '../infrastructure/signed-token.js';

const present = ({ name, reference, role, permissions, workspace }: SessionContext): Session => ({
  name,
  reference,
  role,
  permissions: [...permissions],
  workspace,
});

@ApiTags('session')
@Controller()
export class SessionController {
  constructor(
    @Inject(SESSION_SERVICE) private readonly sessions: DemoSessionService,
    @Inject(CONFIGURATION) private readonly configuration: Configuration,
  ) {}

  @Get('session')
  @Endpoint({
    summary: 'Consultar la sesión actual.',
    access: 'session',
    response: sessionSchema,
    extension: true,
  })
  current(@CurrentSession() session: SessionContext) {
    return present(session);
  }

  @Get('session/demo-accounts')
  @Endpoint({
    summary: 'Listar perfiles de demostración.',
    access: 'public',
    response: listOf(demoAccountSchema),
    errors: [404],
    extension: true,
  })
  async accounts() {
    this.requireDemo();
    return { items: await this.sessions.accounts() };
  }

  @Post('session')
  @Endpoint({
    summary: 'Entrar con un perfil de demostración.',
    access: 'public',
    status: 201,
    body: createSessionSchema,
    response: sessionSchema,
    errors: [404],
    extension: true,
  })
  async signIn(
    @Body(new ZodPipe(createSessionSchema)) body: z.output<typeof createSessionSchema>,
    @Res({ passthrough: true }) response: Response,
  ) {
    this.requireDemo();
    return this.start(response, await this.sessions.signIn(body.accountId));
  }

  @Post('workspaces')
  @Endpoint({
    summary: 'Crear una empresa de demostración y entrar como administrador.',
    access: 'public',
    status: 201,
    body: createWorkspaceSchema,
    response: sessionSchema,
    errors: [404],
    extension: true,
  })
  async createWorkspace(
    @Body(new ZodPipe(createWorkspaceSchema)) body: z.output<typeof createWorkspaceSchema>,
    @Res({ passthrough: true }) response: Response,
  ) {
    this.requireDemo();
    return this.start(response, await this.sessions.createWorkspace(body));
  }

  @Delete('session')
  @Endpoint({ summary: 'Cerrar la sesión.', access: 'public', status: 204, extension: true })
  signOut(@Res({ passthrough: true }) response: Response) {
    response.clearCookie(SESSION_COOKIE, { path: '/' });
  }

  private start(response: Response, result: { token: string; session: SessionContext }) {
    response.cookie(SESSION_COOKIE, result.token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: this.configuration.publicWebUrl.startsWith('https://'),
      path: '/',
      maxAge: SESSION_SECONDS * 1000,
    });
    return present(result.session);
  }

  private requireDemo() {
    if (!this.configuration.demoAuthEnabled) {
      throw new DomainError(
        'not_found',
        'demo_disabled',
        'El acceso de demostración está desactivado.',
      );
    }
  }
}
