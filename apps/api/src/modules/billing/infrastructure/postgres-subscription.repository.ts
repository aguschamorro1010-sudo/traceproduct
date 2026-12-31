import type { Subscription } from '@traceproduct/contracts';
import type { Database } from '@traceproduct/database';
import type { SubscriptionRepository } from '../domain/subscription.repository.js';

export class PostgresSubscriptionRepository implements SubscriptionRepository {
  constructor(private readonly database: Database) {}

  async find(workspaceId: string) {
    const row = await this.database.one<
      Subscription['usage'] & { planCode: Subscription['planCode'] }
    >(
      `SELECT s.plan_code AS "planCode",
         (SELECT count(*) FROM products WHERE workspace_id = $1)::int AS products,
         (SELECT count(*) FROM passports
          WHERE workspace_id = $1 AND current_version_id IS NOT NULL)::int AS published,
         (SELECT count(*) FROM members WHERE workspace_id = $1)::int AS users,
         coalesce((SELECT quantity FROM usage_records WHERE workspace_id = $1
           AND metric = 'imported_rows' AND period = date_trunc('month', now())::date), 0)
           AS "importedRows"
       FROM subscriptions s WHERE s.workspace_id = $1`,
      [workspaceId],
    );
    const { planCode, ...usage } = row!;
    return { planCode, usage };
  }

  async change(workspaceId: string, planCode: Subscription['planCode']): Promise<void> {
    await this.database.query(
      'UPDATE subscriptions SET plan_code = $2, updated_at = now() WHERE workspace_id = $1',
      [workspaceId, planCode],
    );
  }
}
