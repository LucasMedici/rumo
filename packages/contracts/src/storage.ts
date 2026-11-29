import { z } from 'zod'

// ─── Storage (database size and retention) ───────────────────────────────────────────────

/** ok < 70% of the limit, warning < 90%, critical above. */
export const storageLevelSchema = z.enum(['ok', 'warning', 'critical'])
export type StorageLevel = z.infer<typeof storageLevelSchema>

export const retentionPolicySchema = z.object({
  /** Postings published longer ago than this are not ingested (and are removed if kept). */
  maxPostingAgeDays: z.number().int().positive(),
  /** Jobs without interaction that no source listed for this long are removed. */
  unseenDays: z.number().int().positive(),
  /** Jobs without interaction found longer ago than this are removed. */
  maxAgeDays: z.number().int().positive(),
})
export type RetentionPolicy = z.infer<typeof retentionPolicySchema>

export const storageSummarySchema = z.object({
  database: z.object({
    /** Whole database, as counted by the provider's plan limit (includes its internal schemas). */
    usedBytes: z.number().nonnegative(),
    limitBytes: z.number().positive(),
    /** Rumo's own tables (schema `rumo`). */
    appBytes: z.number().nonnegative(),
  }),
  level: storageLevelSchema,
  jobs: z.object({
    total: z.number().int().nonnegative(),
    /** Jobs in someone's list: never removed automatically. */
    kept: z.number().int().nonnegative(),
    bySource: z.array(
      z.object({ key: z.string(), name: z.string(), count: z.number().int().nonnegative() }),
    ),
  }),
  tables: z.array(z.object({ name: z.string(), bytes: z.number().nonnegative() })),
  /** How many more jobs fit before the limit (estimate from the current average size). */
  estimate: z.object({
    bytesPerJob: z.number().positive(),
    remainingJobs: z.number().int().nonnegative(),
  }),
  retention: retentionPolicySchema,
})
export type StorageSummary = z.infer<typeof storageSummarySchema>

export const cleanupPreviewSchema = z.object({
  /** Jobs without interaction that the retention policy removes. */
  jobs: z.number().int().nonnegative(),
  /** Source payloads not fetched for a while (the jobs' own payloads go with them). */
  rawPostings: z.number().int().nonnegative(),
})
export type CleanupPreview = z.infer<typeof cleanupPreviewSchema>

export const cleanupResultSchema = z.object({
  jobs: z.number().int().nonnegative(),
  rawPostings: z.number().int().nonnegative(),
  companies: z.number().int().nonnegative(),
  /** Database size before and after (after compaction). */
  usedBytesBefore: z.number().nonnegative(),
  usedBytesAfter: z.number().nonnegative(),
})
export type CleanupResult = z.infer<typeof cleanupResultSchema>
