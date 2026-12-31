// Real PostgreSQL and Redis without Docker, listening on localhost only.
//   npm run services            keeps both running until Ctrl+C
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { createConnection } from 'node:net';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));

const isOpen = (port) =>
  new Promise((resolve) => {
    const socket = createConnection({ port, host: '127.0.0.1' });
    socket.once('connect', () => (socket.destroy(), resolve(true)));
    socket.once('error', () => resolve(false));
  });

export async function startServices({ postgresPort, redisPort, dataDirectory, persistent }) {
  for (const port of [postgresPort, redisPort]) {
    if (await isOpen(port)) throw new Error(`Port ${port} is already in use`);
  }
  await mkdir(dataDirectory, { recursive: true });
  const { default: EmbeddedPostgres } = await import('embedded-postgres');
  const postgres = new EmbeddedPostgres({
    databaseDir: `${dataDirectory}/postgres`,
    user: 'traceproduct',
    password: 'traceproduct',
    port: postgresPort,
    persistent,
    initdbFlags: ['--encoding=UTF8', '--locale=C'],
    postgresFlags: ['-c', 'listen_addresses=127.0.0.1'],
    onLog: () => {},
  });
  const isNew = !existsSync(`${dataDirectory}/postgres/PG_VERSION`);
  if (isNew) await postgres.initialise();
  await postgres.start();
  if (isNew) await postgres.createDatabase('traceproduct');

  const bundled = `${root}.tools/redis/redis-server`;
  const redis = spawn(
    process.env.REDIS_SERVER_PATH ?? (existsSync(bundled) ? bundled : 'redis-server'),
    ['--port', String(redisPort), '--bind', '127.0.0.1', '--save', '', '--appendonly', 'no'],
    { stdio: 'ignore' },
  );
  let failure;
  redis.once('error', (error) => (failure = error));
  for (let i = 0; i < 100 && !(await isOpen(redisPort)); i += 1) {
    if (failure) break;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  if (failure) {
    await postgres.stop();
    throw new Error('redis-server was not found. Install Redis or set REDIS_SERVER_PATH.', {
      cause: failure,
    });
  }
  return {
    databaseUrl: `postgres://traceproduct:traceproduct@127.0.0.1:${postgresPort}/traceproduct`,
    redisUrl: `redis://127.0.0.1:${redisPort}`,
    async stop() {
      redis.kill();
      await postgres.stop();
    },
  };
}

export const startLocalServices = () =>
  startServices({
    postgresPort: 55432,
    redisPort: 56379,
    dataDirectory: `${root}.data`,
    persistent: true,
  });

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const services = await startLocalServices();
  console.log(
    `PostgreSQL ${services.databaseUrl}\nRedis      ${services.redisUrl}\nCtrl+C to stop.`,
  );
  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.once(signal, () => services.stop().then(() => process.exit(0)));
  }
}
