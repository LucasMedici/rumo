import { z } from 'zod'
import { applicationStatuses, jobListResponseSchema, listJobsQuerySchema } from './jobs.ts'
import { queryList } from './query.ts'

/** GET /jobs — "Minhas vagas", optionally only some application statuses. */
export const myJobsQuerySchema = listJobsQuerySchema.extend({
  status: queryList(z.enum(applicationStatuses), applicationStatuses.length).optional(),
})
export type MyJobsQuery = z.infer<typeof myJobsQuerySchema>

export const myJobsResponseSchema = jobListResponseSchema.extend({
  /** How many jobs of the list are in each status (for the filter chips, regardless of filter). */
  counts: z.record(z.enum(applicationStatuses), z.number().int().nonnegative()),
})
export type MyJobsResponse = z.infer<typeof myJobsResponseSchema>
