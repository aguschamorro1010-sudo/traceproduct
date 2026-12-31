import type { DemoAccount } from '@traceproduct/contracts';
import type { Database } from '@traceproduct/database';
import {
  DomainError,
  isCountryCode,
  notFound,
  permissionsOf,
  type Role,
} from '@traceproduct/domain';
import type { SessionContext } from '../../../shared/actor.js';
import type { DemoSessionService } from '../domain/session.service.js';
import type { SignedToken } from './signed-token.js';

interface MemberRow {
  id: string;
  reference: string;
  name: string;
  role: Role;
  workspace_id: string;
  workspace_name: string;
  country: string;
  default_locale: string;
}

const SELECT = `SELECT m.id, m.reference, m.name, m.role, w.id AS workspace_id,
    w.name AS workspace_name, w.country, w.default_locale
  FROM members m JOIN workspaces w ON w.id = m.workspace_id`;

export class PostgresDemoSessionService implements DemoSessionService {
  constructor(
    private readonly database: Database,
    private readonly tokens: SignedToken,
  ) {}

  /** The member is read on every request, so a role change applies at once. */
  async resolve(token: string): Promise<SessionContext | null> {
    const memberId = this.tokens.verify(token);
    return memberId ? this.find(memberId) : null;
  }

  async accounts(): Promise<DemoAccount[]> {
    const rows = await this.database.query<MemberRow>(
      `${SELECT} ORDER BY w.created_at, w.name, m.role`,
    );
    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      role: row.role,
      workspaceName: row.workspace_name,
    }));
  }

  async signIn(accountId: string) {
    const session = await this.find(accountId);
    if (!session) throw notFound('account');
    return { token: this.tokens.issue(accountId), session };
  }

  async createWorkspace(input: { name: string; country: string; adminName: string }) {
    if (!isCountryCode(input.country)) {
      throw new DomainError('bad_request', 'invalid_country', 'Selecciona un país válido.');
    }
    const memberId = await this.database.run(async () => {
      const workspace = await this.database.one<{ id: string }>(
        'INSERT INTO workspaces (name, country) VALUES ($1, $2) RETURNING id',
        [input.name, input.country],
      );
      const id = workspace!.id;
      await this.database.query(
        "INSERT INTO subscriptions (workspace_id, plan_code) VALUES ($1, 'starter')",
        [id],
      );
      await this.database.query(
        "INSERT INTO integration_connections (workspace_id, system) VALUES ($1, 'demo-erp')",
        [id],
      );
      const member = await this.database.one<{ id: string }>(
        `INSERT INTO members (workspace_id, reference, name, role)
         VALUES ($1, 'admin-01', $2, 'admin') RETURNING id`,
        [id, input.adminName],
      );
      return member!.id;
    });
    return this.signIn(memberId);
  }

  private async find(memberId: string): Promise<SessionContext | null> {
    const row = await this.database.one<MemberRow>(`${SELECT} WHERE m.id::text = $1`, [memberId]);
    return (
      row && {
        workspaceId: row.workspace_id,
        reference: row.reference,
        name: row.name,
        role: row.role,
        permissions: permissionsOf(row.role),
        workspace: {
          id: row.workspace_id,
          name: row.workspace_name,
          country: row.country,
          defaultLocale: row.default_locale,
        },
      }
    );
  }
}
