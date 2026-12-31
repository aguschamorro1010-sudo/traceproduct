import { existsSync } from 'node:fs';
import { isAbsolute, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

export const repositoryRoot = fileURLToPath(new URL('../../../', import.meta.url));

const DEVELOPMENT_SECRET = 'development-only-secret-change-me-please';

const schema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    API_PORT: z.coerce.number().int().default(4000),
    DATABASE_URL: z
      .string()
      .default('postgres://traceproduct:traceproduct@127.0.0.1:55432/traceproduct'),
    REDIS_URL: z.string().default('redis://127.0.0.1:56379'),
    QUEUE_PREFIX: z.string().default('traceproduct'),
    PUBLIC_WEB_URL: z.url().default('http://localhost:3000'),
    SESSION_SECRET: z.string().min(32).default(DEVELOPMENT_SECRET),
    /** Password-free profile picker. Only for demonstrations with fictional data. */
    DEMO_AUTH_ENABLED: z.stringbool().optional(),
    STORAGE_DRIVER: z.enum(['local', 's3']).default('local'),
    STORAGE_LOCAL_PATH: z.string().default('.data/objects'),
    S3_ENDPOINT: z.url().optional(),
    S3_REGION: z.string().default('us-east-1'),
    S3_BUCKET: z.string().default('traceproduct'),
    S3_ACCESS_KEY_ID: z.string().optional(),
    S3_SECRET_ACCESS_KEY: z.string().optional(),
  })
  .superRefine((env, context) => {
    if (env.NODE_ENV === 'production' && env.SESSION_SECRET === DEVELOPMENT_SECRET) {
      context.addIssue({
        code: 'custom',
        path: ['SESSION_SECRET'],
        message: 'Set a private SESSION_SECRET in production.',
      });
    }
  });

export type Configuration = ReturnType<typeof loadConfiguration>;

export function loadConfiguration(source?: Record<string, string | undefined>) {
  if (!source) {
    const file = resolve(repositoryRoot, '.env');
    if (existsSync(file)) process.loadEnvFile(file);
  }
  const parsed = schema.safeParse(source ?? process.env);
  if (!parsed.success) {
    throw new Error(`Invalid configuration:\n${z.prettifyError(parsed.error)}`);
  }
  const env = parsed.data;
  return {
    environment: env.NODE_ENV,
    apiPort: env.API_PORT,
    databaseUrl: env.DATABASE_URL,
    redisUrl: env.REDIS_URL,
    queuePrefix: env.QUEUE_PREFIX,
    publicWebUrl: env.PUBLIC_WEB_URL.replace(/\/$/, ''),
    sessionSecret: env.SESSION_SECRET,
    demoAuthEnabled: env.DEMO_AUTH_ENABLED ?? env.NODE_ENV !== 'production',
    storage: {
      driver: env.STORAGE_DRIVER,
      localPath: isAbsolute(env.STORAGE_LOCAL_PATH)
        ? env.STORAGE_LOCAL_PATH
        : resolve(repositoryRoot, env.STORAGE_LOCAL_PATH),
      endpoint: env.S3_ENDPOINT,
      region: env.S3_REGION,
      bucket: env.S3_BUCKET,
      accessKeyId: env.S3_ACCESS_KEY_ID,
      secretAccessKey: env.S3_SECRET_ACCESS_KEY,
    },
  };
}
