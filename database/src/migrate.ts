import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import type { Database } from './database.js';

const directory = fileURLToPath(new URL('../../migrations/', import.meta.url));
const LOCK = 7_263_001;

/** Applies pending migrations in order, in one transaction, and returns their names. */
export async function migrate(database: Database): Promise<string[]> {
  const files = (await readdir(directory)).filter((name) => name.endsWith('.sql')).sort();
  return database.run(async () => {
    await database.query('SELECT pg_advisory_xact_lock($1)', [LOCK]);
    await database.query(
      `CREATE TABLE IF NOT EXISTS schema_migrations (
         name text PRIMARY KEY, checksum text NOT NULL, applied_at timestamptz NOT NULL DEFAULT now())`,
    );
    const applied = new Map(
      (
        await database.query<{ name: string; checksum: string }>(
          'SELECT name, checksum FROM schema_migrations',
        )
      ).map((row) => [row.name, row.checksum]),
    );
    const executed: string[] = [];
    for (const name of files) {
      const sql = await readFile(`${directory}${name}`, 'utf8');
      const checksum = createHash('sha256').update(sql).digest('hex');
      const previous = applied.get(name);
      if (previous === checksum) continue;
      if (previous) throw new Error(`Migration ${name} changed after it was applied`);
      await database.query(sql);
      await database.query('INSERT INTO schema_migrations (name, checksum) VALUES ($1, $2)', [
        name,
        checksum,
      ]);
      executed.push(name);
    }
    return executed;
  });
}
