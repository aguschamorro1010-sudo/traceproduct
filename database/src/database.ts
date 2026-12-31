import { AsyncLocalStorage } from 'node:async_hooks';
import pg from 'pg';

// Calendar days stay as text: turning them into a Date would shift them across time zones.
pg.types.setTypeParser(pg.types.builtins.DATE, (value) => value);

/** Port used by application code that needs several writes to succeed or fail together. */
export interface TransactionRunner {
  run<T>(work: () => Promise<T>): Promise<T>;
}

/**
 * PostgreSQL access. Queries made inside `run` join its transaction, so repositories do not
 * need a transaction argument. Nested calls reuse the outer transaction.
 */
export class Database implements TransactionRunner {
  readonly pool: pg.Pool;
  private readonly current = new AsyncLocalStorage<pg.PoolClient>();

  constructor(connectionString: string) {
    this.pool = new pg.Pool({ connectionString, max: 10 });
    // An idle connection dropped by the server must not crash the process.
    this.pool.on('error', (error) => {
      console.error(JSON.stringify({ event: 'database.idle_error', message: error.message }));
    });
  }

  async query<Row extends pg.QueryResultRow>(
    text: string,
    values: readonly unknown[] = [],
  ): Promise<Row[]> {
    const executor = this.current.getStore() ?? this.pool;
    return (await executor.query<Row>(text, [...values])).rows;
  }

  async one<Row extends pg.QueryResultRow>(
    text: string,
    values: readonly unknown[] = [],
  ): Promise<Row | null> {
    return (await this.query<Row>(text, values))[0] ?? null;
  }

  async run<T>(work: () => Promise<T>): Promise<T> {
    if (this.current.getStore()) return work();
    const client = await this.pool.connect();
    let broken: Error | undefined;
    try {
      await client.query('BEGIN');
      const result = await this.current.run(client, work);
      await client.query('COMMIT');
      return result;
    } catch (error) {
      await client.query('ROLLBACK').catch((failure: Error) => {
        broken = failure;
      });
      throw error;
    } finally {
      client.release(broken);
    }
  }

  close(): Promise<void> {
    return this.pool.end();
  }
}
