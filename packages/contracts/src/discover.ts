import { z } from 'zod'
import { searchLocations } from './job-enums.ts'
import { jobListResponseSchema, listJobsQuerySchema, seniorities, workModes } from './jobs.ts'
import { discoverSortSchema } from './match.ts'
import { queryList as list } from './query.ts'
import { skillSlugSchema } from './skills.ts'

/** "Not informed": jobs whose source didn't say (a value of its own in the filters). */
export const UNKNOWN = 'unknown'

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
  /** Technologies the job must ask for (all of them). */
  skill: list(skillSlugSchema, 10).optional(),
  /** true: only the dismissed jobs (to restore one). By default they are hidden. */
  dismissed: z.stringbool().optional(),
  /** Newest first (default) or best fit with the profile first (Match Score). */
  sort: discoverSortSchema.default('recent'),
})
export type DiscoverQuery = z.infer<typeof discoverQuerySchema>

export const discoverResponseSchema = jobListResponseSchema.extend({
  /** How many jobs match the filters (all pages). */
  total: z.number().int().nonnegative(),
  /**
   * Technologies of the jobs that match the other filters, most common first (to offer them in
   * the technology filter with counts).
   */
  skillCounts: z.array(z.object({ skill: z.string(), count: z.number().int().positive() })),
})
export type DiscoverResponse = z.infer<typeof discoverResponseSchema>
