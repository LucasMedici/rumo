import { z } from 'zod'

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  HOST: z.string().default('0.0.0.0'),
  PORT: z.coerce.number().int().positive().default(3333),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  CORS_ORIGIN: z.string().default('http://localhost:3000'),
  DATABASE_URL: z
    .string()
    .regex(/^postgres(ql)?:\/\//, 'must be a postgresql:// connection string'),
  SUPABASE_URL: z.url().transform((url) => url.replace(/\/+$/, '')),
  /** Max requests per IP per minute (all routes). */
  RATE_LIMIT_MAX: z.coerce.number().int().positive().default(100),
  /**
   * Trust X-Forwarded-For to get the client IP. Enable ONLY behind a reverse proxy/load balancer
   * (e.g. in production); otherwise clients could spoof their IP and bypass the rate limit.
   */
  TRUST_PROXY: z.stringbool().default(false),
  /** Optional GitHub token (no scopes needed) to raise the API limit from 60 to 5,000 req/hour. */
  GITHUB_TOKEN: z.string().trim().min(1).optional(),
  /** Optional free Himalayas API key: 60 requests/minute (works without one, with lower limits). */
  HIMALAYAS_API_KEY: z.string().trim().min(1).optional(),
  /** Retention (days): postings published longer ago are not ingested. */
  RETENTION_MAX_POSTING_AGE_DAYS: z.coerce.number().int().positive().default(30),
  /** Jobs without interaction that no source listed for this long are removed. */
  RETENTION_UNSEEN_DAYS: z.coerce.number().int().positive().default(30),
  /** Jobs without interaction found longer ago than this are removed. */
  RETENTION_MAX_AGE_DAYS: z.coerce.number().int().positive().default(60),
  /**
   * Master key (base64 of 32 random bytes: `openssl rand -base64 32`) that encrypts the users' AI
   * API keys in the database. Without it the API runs, but AI keys can't be saved. Changing it
   * makes the saved keys unreadable (the users connect again).
   */
  AI_KEYS_ENCRYPTION_KEY: z
    .string()
    .trim()
    .refine((value) => Buffer.from(value, 'base64').length === 32, {
      message: 'must be base64 of 32 bytes (openssl rand -base64 32)',
    })
    .optional(),
  /** Database size limit of the provider's plan (Supabase Free: 500 MB). */
  DATABASE_SIZE_LIMIT_MB: z.coerce.number().int().positive().default(500),
})

export type Env = z.infer<typeof envSchema>

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const result = envSchema.safeParse(source)
  if (!result.success) {
    console.error('Invalid environment variables:\n', z.prettifyError(result.error))
    process.exit(1)
  }
  return result.data
}
