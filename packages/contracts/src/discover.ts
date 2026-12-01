import { z } from 'zod'
import { jobListResponseSchema, listJobsQuerySchema, seniorities, workModes } from './jobs.ts'
import { searchLocations } from './sources.ts'

/** "Not informed": jobs whose source didn't say (a value of its own in the filters). */
export const UNKNOWN = 'unknown'

/** "mid,senior" (query string) or ["mid", "senior"] → list; empty values are dropped. */
const list = <T extends z.ZodType>(item: T, max: number) =>
  z.preprocess(
    (value) =>
      (Array.isArray(value) ? value : String(value ?? '').split(','))
        .map((entry) => String(entry).trim())
        .filter(Boolean),
    z.array(item).max(max),
  )

/** GET /discover — filters of "Descobrir" (all optional; together they narrow the list). */
export const discoverQuerySchema = listJobsQuerySchema.extend({
  /** Words in the title or the company (accents and case ignored). */
  q: z.string().trim().max(100).optional(),
  /** Only the jobs of one saved search. */
  searchId: z.uuid().optional(),
  seniority: list(z.enum([...seniorities, UNKNOWN]), seniorities.length + 1).optional(),
  workMode: list(z.enum([...workModes, UNKNOWN]), workModes.length + 1).optional(),
  location: list(z.enum(searchLocations), searchLocations.length).optional(),
  source: list(
    z
      .string()
      .regex(/^[a-z0-9-]+$/)
      .max(40),
    10,
  ).optional(),
  /** Only jobs found since then and not saved ("Nova": since the latest "Buscar vagas"). */
  foundSince: z.iso.datetime().optional(),
  /** true: only the dismissed jobs (to restore one). By default they are hidden. */
  dismissed: z.stringbool().optional(),
})
export type DiscoverQuery = z.infer<typeof discoverQuerySchema>

export const discoverResponseSchema = jobListResponseSchema.extend({
  /** How many jobs match the filters (all pages). */
  total: z.number().int().nonnegative(),
})
export type DiscoverResponse = z.infer<typeof discoverResponseSchema>
