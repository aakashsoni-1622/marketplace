import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: resolve(here, '../../../../.env') });
import { z } from 'zod';

const origin = z
  .string()
  .url()
  .refine(
    (v) => new URL(v).origin === v,
    'must be a bare origin like https://admin.example.com (no path, no trailing slash)',
  );

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  LOG_LEVEL: z
    .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
    .default('info'),
  CORS_ORIGINS: z
    .string()
    .default('')
    .transform((v) =>
      v
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    )
    .pipe(z.array(origin)),
  TRUST_PROXY: z.coerce.number().int().min(0).default(0),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(60_000),
  RATE_LIMIT_MAX: z.coerce.number().int().positive().default(120),
  BODY_LIMIT: z
    .string()
    .regex(/^\d+(b|kb|mb)$/i, 'must look like 100kb or 1mb')
    .default('100kb'),
  SHUTDOWN_TIMEOUT_MS: z.coerce.number().int().positive().default(10_000),
  REDIS_URL: z.string().url().default('redis://localhost:6379'),
  DATABASE_URL: z.string().url(),
  AUTH_TOKEN_PEPPER: z.string().min(32),
  SESSION_IDLE_TTL_MS: z.coerce.number().int().positive().default(24 * 60 * 60 * 1000),
  SESSION_ABSOLUTE_TTL_MS: z.coerce.number().int().positive().default(30 * 24 * 60 * 60 * 1000),
  SESSION_TOUCH_INTERVAL_MS: z.coerce.number().int().positive().default(5 * 60 * 1000),
  REFRESH_TOKEN_TTL_MS: z.coerce.number().int().positive().default(30 * 24 * 60 * 60 * 1000),
  SESSION_COOKIE_NAME: z.string().min(1).default('session'),
  REFRESH_COOKIE_NAME: z.string().min(1).default('refresh'),
  COOKIE_SECURE: z.coerce.boolean().default(false),
  COOKIE_SAME_SITE: z.enum(['lax', 'strict', 'none']).default('lax'),
  CSRF_COOKIE_NAME: z.string().min(1).default('csrf'),
});

export type Env = z.infer<typeof envSchema>;

function loadEnv(): Env {
  const result = envSchema.safeParse(process.env);
  if (!result.success) {
    // Print variable names and reasons only, never values (they may be secrets).
    const lines = result.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`);
    console.error(`Invalid environment configuration:\n${lines.join('\n')}`);
    process.exit(1);
  }
  return result.data;
}

// Validated once at startup. The app refuses to start if anything is wrong.
export const env = loadEnv();
