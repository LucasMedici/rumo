import { readFileSync } from 'node:fs'
import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '../generated/prisma/client.js'

/** Supabase's root CA: lets us verify the server certificate, not just encrypt the connection. */
const supabaseCa = readFileSync(new URL('../../certs/supabase-ca.crt', import.meta.url), 'utf8')

/** All application tables live in this schema (never exposed through Supabase's Data API). */
export const DB_SCHEMA = 'rumo'

/**
 * Opening a connection (TLS + Supabase pooler) costs ~1 s from far away; pg closes idle ones
 * after 10 s by default, so almost every click after a pause paid that again. Keep them for 5 min.
 */
const IDLE_CONNECTION_MS = 5 * 60_000

export function createPrisma(databaseUrl: string) {
  const adapter = new PrismaPg(
    {
      connectionString: databaseUrl,
      ssl: { ca: supabaseCa, rejectUnauthorized: true },
      idleTimeoutMillis: IDLE_CONNECTION_MS,
      max: 5,
    },
    { schema: DB_SCHEMA },
  )
  return new PrismaClient({ adapter })
}

export type Prisma = ReturnType<typeof createPrisma>
