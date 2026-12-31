import type { ActivityEvent, Page } from '@traceproduct/contracts';
import type { Database } from '@traceproduct/database';
import type { Actor } from '../../../shared/actor.js';
import type { ActivityLog, ActivityRecord } from '../domain/activity-log.js';

export class PostgresActivityLog implements ActivityLog {
  constructor(private readonly database: Database) {}

  async record(actor: Actor, activity: ActivityRecord): Promise<void> {
    await this.database.query(
      `INSERT INTO activity_events
         (workspace_id, event, entity_type, entity_id, version, actor_reference, details)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [
        actor.workspaceId,
        activity.event,
        activity.entityType,
        activity.entityId,
        activity.version ?? null,
        actor.reference,
        JSON.stringify(activity.details ?? {}),
      ],
    );
  }

  async recordEdit(actor: Actor, activity: ActivityRecord & { fields: string[] }): Promise<void> {
    const last = await this.database.one<{ id: string; details: { fields?: string[] } }>(
      `SELECT id, details FROM (
         SELECT * FROM activity_events WHERE workspace_id = $1 AND entity_id = $2
         ORDER BY id DESC LIMIT 1) latest
       WHERE event = $3 AND version = $4 AND actor_reference = $5
         AND occurred_at > now() - interval '10 minutes'`,
      [
        actor.workspaceId,
        activity.entityId,
        activity.event,
        activity.version ?? null,
        actor.reference,
      ],
    );
    const fields = [...new Set([...(last?.details.fields ?? []), ...activity.fields])].sort();
    const details = { ...activity.details, fields };
    if (last) {
      await this.database.query(
        'UPDATE activity_events SET details = $1, occurred_at = now() WHERE id = $2',
        [JSON.stringify(details), last.id],
      );
    } else {
      await this.record(actor, { ...activity, details });
    }
  }

  async list(
    workspaceId: string,
    query: { page: number; pageSize: number; entityId?: string | undefined },
  ): Promise<Page<ActivityEvent>> {
    const filter = 'a.workspace_id = $1 AND ($2::uuid IS NULL OR a.entity_id = $2)';
    const values = [workspaceId, query.entityId ?? null];
    const [rows, total] = await Promise.all([
      this.database.query<{
        id: string;
        event: string;
        entity_type: string;
        entity_id: string;
        version: number | null;
        actor_reference: string;
        actor_name: string | null;
        details: Record<string, unknown>;
        occurred_at: Date;
      }>(
        `SELECT a.*, m.name AS actor_name FROM activity_events a
         LEFT JOIN members m
           ON m.workspace_id = a.workspace_id AND m.reference = a.actor_reference
         WHERE ${filter} ORDER BY a.occurred_at DESC, a.id DESC LIMIT $3 OFFSET $4`,
        [...values, query.pageSize, (query.page - 1) * query.pageSize],
      ),
      this.database.one<{ count: number }>(
        `SELECT count(*)::int AS count FROM activity_events a WHERE ${filter}`,
        values,
      ),
    ]);
    return {
      items: rows.map((row) => ({
        id: row.id,
        event: row.event,
        entityType: row.entity_type,
        entityId: row.entity_id,
        version: row.version,
        actorReference: row.actor_reference,
        actorName: row.actor_name,
        details: row.details,
        occurredAt: row.occurred_at.toISOString(),
      })),
      total: total!.count,
      page: query.page,
      pageSize: query.pageSize,
    };
  }
}
