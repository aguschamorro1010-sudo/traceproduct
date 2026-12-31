import type { Integration, SimulationMode } from '@traceproduct/contracts';
import type { Database } from '@traceproduct/database';
import { notFound, type CircuitSnapshot, type CircuitState } from '@traceproduct/domain';
import { isoOrNull } from '../../../shared/dates.js';
import type { ConnectionRepository } from '../domain/job.repository.js';

export class PostgresConnectionRepository implements ConnectionRepository {
  constructor(private readonly database: Database) {}

  async list(workspaceId: string): Promise<Integration[]> {
    const rows = await this.database.query<
      Omit<Integration, 'nextAttemptAt' | 'lastSuccessAt'> & {
        nextAttemptAt: Date | null;
        lastSuccessAt: Date | null;
      }
    >(
      `SELECT system, simulation_mode AS "simulationMode", circuit_state AS "circuitState",
         consecutive_failures AS "consecutiveFailures", next_attempt_at AS "nextAttemptAt",
         last_success_at AS "lastSuccessAt", last_error AS "lastError"
       FROM integration_connections WHERE workspace_id = $1 ORDER BY system`,
      [workspaceId],
    );
    return rows.map((row) => ({
      ...row,
      nextAttemptAt: isoOrNull(row.nextAttemptAt),
      lastSuccessAt: isoOrNull(row.lastSuccessAt),
    }));
  }

  async setMode(workspaceId: string, system: string, mode: SimulationMode): Promise<boolean> {
    const row = await this.database.one(
      `UPDATE integration_connections SET simulation_mode = $3
       WHERE workspace_id = $1 AND system = $2 RETURNING id`,
      [workspaceId, system, mode],
    );
    return row !== null;
  }

  updateCircuit<T>(
    workspaceId: string,
    system: string,
    change: (current: CircuitSnapshot) => {
      next: CircuitSnapshot;
      result: T;
      outcome?: { error: string } | 'success';
    },
  ): Promise<T> {
    return this.database.run(async () => {
      const row = await this.database.one<{
        id: string;
        circuit_state: CircuitState;
        consecutive_failures: number;
        next_attempt_at: Date | null;
      }>(
        `SELECT * FROM integration_connections WHERE workspace_id = $1 AND system = $2 FOR UPDATE`,
        [workspaceId, system],
      );
      if (!row) throw notFound('integration');
      const { next, result, outcome } = change({
        state: row.circuit_state,
        consecutiveFailures: row.consecutive_failures,
        nextAttemptAt: row.next_attempt_at,
      });
      const succeeded = outcome === 'success';
      await this.database.query(
        `UPDATE integration_connections SET circuit_state = $2, consecutive_failures = $3,
           next_attempt_at = $4,
           last_success_at = CASE WHEN $5 THEN now() ELSE last_success_at END,
           last_error = CASE WHEN $5 THEN NULL ELSE coalesce($6, last_error) END
         WHERE id = $1`,
        [
          row.id,
          next.state,
          next.consecutiveFailures,
          next.nextAttemptAt,
          succeeded,
          outcome && outcome !== 'success' ? outcome.error.slice(0, 500) : null,
        ],
      );
      return result;
    });
  }

  async linkExternal(
    workspaceId: string,
    system: string,
    externalId: string,
    productId: string,
  ): Promise<void> {
    await this.database.query(
      `INSERT INTO external_references (workspace_id, system, external_id, product_id)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (workspace_id, system, external_id)
       DO UPDATE SET product_id = EXCLUDED.product_id, synced_at = now()`,
      [workspaceId, system, externalId, productId],
    );
  }
}
