import { config as loadEnv } from 'dotenv';
import { z } from 'zod';

loadEnv();

const envSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'production', 'test'])
    .default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  API_PREFIX: z.string().default('/api/v1'),
  MONGODB_URI: z.string().min(1, 'MONGODB_URI is required'),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
  JWT_EXPIRES_IN: z.string().default('15m'),
  JWT_REFRESH_SECRET: z
    .string()
    .min(32, 'JWT_REFRESH_SECRET must be at least 32 characters'),
  JWT_REFRESH_EXPIRES_IN: z.string().default('7d'),
  BCRYPT_ROUNDS: z.coerce.number().int().min(10).max(14).default(12),
  CORS_ORIGIN: z.string().optional(),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(15 * 60 * 1000),
  RATE_LIMIT_MAX: z.coerce.number().int().positive().default(100),
  AUTH_RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(15 * 60 * 1000),
  AUTH_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(30),
  REDIS_HOST: z.string().default('127.0.0.1'),
  REDIS_PORT: z.coerce.number().int().positive().default(6379),
  REDIS_PASSWORD: z.string().optional(),

  /** PayOS (https://payos.vn) — leave empty to disable payment link creation; webhook still needs keys to verify. */
  PAYOS_CLIENT_ID: z.string().default(''),
  PAYOS_API_KEY: z.string().default(''),
  PAYOS_CHECKSUM_KEY: z.string().default(''),
  PAYOS_PARTNER_CODE: z.string().optional(),
  /** Full URLs for PayOS redirect after payment / cancel. */
  PAYOS_RETURN_URL: z.string().default(''),
  PAYOS_CANCEL_URL: z.string().default(''),
  /**
   * If true, webhook enqueues `markOrderPaid` on BullMQ (Redis) instead of inline.
   * Worker is started from server when true.
   */
  PAYOS_LOYALTY_ASYNC: z
    .string()
    .default('false')
    .transform((s) => s === 'true'),

  /** AI Customer Advisor — Groq (OpenAI-compatible) free tier. */
  AI_PROVIDER: z.enum(['groq']).default('groq'),
  GROQ_API_KEY: z.string().default(''),
  AI_MODEL: z.string().default('llama-3.1-8b-instant'),
  AI_MAX_PRODUCTS: z.coerce.number().int().min(1).max(50).default(20),
  AI_MAX_MESSAGES: z.coerce.number().int().min(1).max(30).default(12),
  AI_MAX_MESSAGE_CHARS: z.coerce.number().int().min(100).max(8000).default(2000),
  AI_COMPLETION_MAX_TOKENS: z.coerce.number().int().min(64).max(2048).default(512),
  AI_REQUEST_TIMEOUT_MS: z.coerce.number().int().min(5000).max(120000).default(25000),
  AI_CONTEXT_QUERY_MAX_CHARS: z.coerce.number().int().min(10).max(200).default(80),
  AI_RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(15 * 60 * 1000),
  AI_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(30),
});

export type Env = z.infer<typeof envSchema>;

function loadEnvConfig(): Env {
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const msg = parsed.error.flatten().fieldErrors;
    throw new Error(`Invalid environment: ${JSON.stringify(msg)}`);
  }
  return parsed.data;
}

export const env = loadEnvConfig();
