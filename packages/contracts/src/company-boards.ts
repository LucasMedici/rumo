import { z } from 'zod'

/** ATS providers whose public job boards Rumo reads. */
export const boardProviderSchema = z.enum(['greenhouse', 'lever', 'ashby'])
export type BoardProvider = z.infer<typeof boardProviderSchema>

/** "greenhouse:anthropic": a board in search options and job payloads. */
export const boardIdSchema = z
  .string()
  .regex(/^(greenhouse|lever|ashby):[A-Za-z0-9._-]{1,100}$/, 'Invalid company board')

export const companyBoardStatuses = ['active', 'suggested', 'ignored'] as const
export const companyBoardStatusSchema = z.enum(companyBoardStatuses)
export type CompanyBoardStatus = z.infer<typeof companyBoardStatusSchema>

export const companyBoardOriginSchema = z.enum(['catalog', 'hacker_news', 'user'])

/** A company career site and whether the user's searches fetch it. */
export const companyBoardSchema = z.object({
  id: z.uuid(),
  boardId: boardIdSchema,
  provider: boardProviderSchema,
  slug: z.string(),
  name: z.string(),
  countryCode: z.string().nullable(),
  origin: companyBoardOriginSchema,
  status: companyBoardStatusSchema,
  /** At the last check: open jobs, and those that fit the user's searches. */
  openJobs: z.number().int().nonnegative().nullable(),
  matchingJobs: z.number().int().nonnegative().nullable(),
  lastCheckedAt: z.iso.datetime().nullable(),
  /** The company's job board page. */
  url: z.url(),
})
export type CompanyBoard = z.infer<typeof companyBoardSchema>

/** GET /company-boards — the user's companies (the search form lists the active ones). */
export const companyBoardListResponseSchema = z.object({ items: z.array(companyBoardSchema) })
