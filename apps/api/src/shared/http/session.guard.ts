import {
  createParamDecorator,
  Inject,
  Injectable,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { DomainError } from '@traceproduct/domain';
import type { Request } from 'express';
import type { SessionContext } from '../actor.js';
import { SESSION_SERVICE } from '../tokens.js';
import type { SessionService } from '../../modules/session/domain/session.service.js';
import { ACCESS, type Access } from './endpoint.js';

export const SESSION_COOKIE = 'tp_session';
type SessionRequest = Request & { session?: SessionContext };

export function readToken(request: Request): string | null {
  const [scheme, bearer] = (request.headers.authorization ?? '').split(' ');
  if (scheme === 'Bearer' && bearer) return bearer;
  for (const part of (request.headers.cookie ?? '').split(';')) {
    const [name, value] = part.trim().split('=');
    if (name === SESSION_COOKIE && value) return value;
  }
  return null;
}

/** Applies to every route. A route without declared access is refused, not left open. */
@Injectable()
export class SessionGuard implements CanActivate {
  constructor(
    @Inject(Reflector) private readonly reflector: Reflector,
    @Inject(SESSION_SERVICE) private readonly sessions: SessionService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const access = this.reflector.get<Access | undefined>(ACCESS, context.getHandler());
    if (access === 'public') return true;
    const request = context.switchToHttp().getRequest<SessionRequest>();
    const token = readToken(request);
    const session = token ? await this.sessions.resolve(token) : null;
    if (!session) {
      throw new DomainError('unauthenticated', 'session_required', 'Inicia sesión para continuar.');
    }
    if (!access || (access !== 'session' && !session.permissions.includes(access))) {
      throw new DomainError('forbidden', 'forbidden', 'Tu perfil no permite esta operación.');
    }
    request.session = session;
    return true;
  }
}

export const CurrentSession = createParamDecorator(
  (_: unknown, context: ExecutionContext): SessionContext =>
    context.switchToHttp().getRequest<SessionRequest>().session!,
);
