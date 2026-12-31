// Starts the whole product on this machine.
//   npm run dev                         development, data kept in .data/
//   node infrastructure/local/dev.mjs --e2e
//                                       production build, throwaway data (used by the E2E tests)
import { spawn } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { startLocalServices, startServices } from './services.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const e2e = process.argv.includes('--e2e');
const temporary = e2e ? await mkdtemp(join(tmpdir(), 'traceproduct-e2e-')) : null;
const children = [];
let services;
let stopping = false;

async function stop(code) {
  if (stopping) return;
  stopping = true;
  await Promise.all(
    children
      .filter((child) => child.exitCode === null && child.signalCode === null)
      .map((child) => {
        const exited = new Promise((resolve) => child.once('exit', resolve));
        child.kill('SIGTERM');
        const force = setTimeout(() => child.kill('SIGKILL'), 8000);
        return exited.finally(() => clearTimeout(force));
      }),
  );
  await services?.stop();
  if (temporary) await rm(temporary, { recursive: true, force: true });
  process.exit(code);
}
process.once('SIGINT', () => void stop(0));
process.once('SIGTERM', () => void stop(0));

const tool = (path) => join(root, 'node_modules', path);
const launch = (args, options) =>
  // Own process group: Ctrl+C reaches this script only, which then stops everything in order.
  spawn(process.execPath, args, { cwd: root, stdio: 'inherit', detached: true, ...options });

const run = (args, options) =>
  new Promise((resolve, reject) => {
    launch(args, options)
      .once('error', reject)
      .once('exit', (code) =>
        code === 0 ? resolve() : reject(new Error(`${args.join(' ')} ended with code ${code}`)),
      );
  });

function keep(name, args, options) {
  const child = launch(args, options);
  children.push(child);
  child.once('exit', (code) => {
    if (stopping) return;
    console.error(`${name} stopped unexpectedly (code ${code}).`);
    void stop(1);
  });
}

try {
  const external = process.env.DATABASE_URL && process.env.REDIS_URL;
  services = external
    ? {
        databaseUrl: process.env.DATABASE_URL,
        redisUrl: process.env.REDIS_URL,
        stop: async () => {},
      }
    : e2e
      ? await startServices({
          postgresPort: 55632,
          redisPort: 56579,
          dataDirectory: temporary,
          persistent: false,
        })
      : await startLocalServices();
  const env = {
    ...process.env,
    DATABASE_URL: services.databaseUrl,
    REDIS_URL: services.redisUrl,
    ...(e2e && {
      NODE_ENV: 'production',
      SESSION_SECRET: 'end-to-end-tests-only-secret-0123456789',
      DEMO_AUTH_ENABLED: 'true',
      QUEUE_PREFIX: 'traceproduct-e2e',
      STORAGE_LOCAL_PATH: join(temporary, 'objects'),
    }),
  };
  if (!e2e) await run([tool('typescript/bin/tsc'), '-b']);
  await run(['database/dist/src/cli/migrate.js'], { env });
  await run(['database/dist/src/cli/seed.js', '--if-empty'], { env });

  const watch = e2e ? [] : ['--watch'];
  if (!e2e)
    keep('TypeScript', [tool('typescript/bin/tsc'), '-b', '--watch', '--preserveWatchOutput']);
  keep('API', [...watch, 'apps/api/dist/main.js'], { env });
  keep('Worker', [...watch, 'apps/worker/dist/main.js'], { env });
  keep('Web', [tool('next/dist/bin/next'), e2e ? 'start' : 'dev', '--port', '3000'], {
    env,
    cwd: join(root, 'apps/web'),
  });
  console.log('\nTraceProduct: http://localhost:3000   API: http://localhost:4000/api/docs\n');
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  await stop(1);
}
