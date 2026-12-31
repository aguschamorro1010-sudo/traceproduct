import type { DemoAccount } from '@traceproduct/contracts';
import type { SessionContext } from '../../../shared/actor.js';

/**
 * Port for identity. The rest of the API only depends on `resolve`, so an OIDC adapter can
 * replace the demonstration one without touching other modules.
 */
export interface SessionService {
  resolve(token: string): Promise<SessionContext | null>;
}

/** Password-free sign-in for demonstrations. Never use it with real data. */
export interface DemoSessionService extends SessionService {
  accounts(): Promise<DemoAccount[]>;
  signIn(accountId: string): Promise<{ token: string; session: SessionContext }>;
  createWorkspace(input: {
    name: string;
    country: string;
    adminName: string;
  }): Promise<{ token: string; session: SessionContext }>;
}
