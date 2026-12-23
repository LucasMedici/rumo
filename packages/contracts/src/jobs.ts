import { z } from 'zod'
import {
  applicationStatusSchema,
  employmentTypeSchema,
  jobStatusSchema,
  salaryPeriodSchema,
  senioritySchema,
  workModeSchema,
} from './job-enums.ts'
import { matchSchema } from './match.ts'
import { qualitySchema } from './quality.ts'

// Enumerations live in a leaf module (match.ts needs them and jobs.ts needs match.ts).
export * from './job-enums.ts'

// ─── Input: manual import / edit ─────────────────────────────────────────────────────────

/** Only http(s) links: blocks `javascript:` and similar URLs that would become XSS in a link. */
export const httpUrlSchema = z.url({ protocol: /^https?$/, hostname: z.regexes.domain })
const httpUrl = httpUrlSchema

const salaryAmount = z.number().int().nonnegative().max(100_000_000)

const jobFieldsSchema = z.object({
  title: z.string().trim().min(2).max(200),
  companyName: z.string().trim().min(1).max(200),
  description: z.string().trim().min(20).max(50_000),
  applyUrl: httpUrl.max(2_000).nullish(),
  locationText: z.string().trim().max(200).nullish(),
  countryCode: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{2}$/)
    .nullish(),
  workMode: workModeSchema.nullish(),
  seniority: senioritySchema.nullish(),
  employmentType: employmentTypeSchema.nullish(),
  salaryMin: salaryAmount.nullish(),
  salaryMax: salaryAmount.nullish(),
  salaryCurrency: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{3}$/)
    .nullish(),
  salaryPeriod: salaryPeriodSchema.nullish(),
})

type SalaryFields = Partial<
  Pick<
    z.infer<typeof jobFieldsSchema>,
    'salaryMin' | 'salaryMax' | 'salaryCurrency' | 'salaryPeriod'
  >
>

/** Salary rules shared by import and edit. */
function checkSalary(data: SalaryFields, ctx: z.RefinementCtx) {
  const hasAmount = data.salaryMin != null || data.salaryMax != null
  if (data.salaryMin != null && data.salaryMax != null && data.salaryMin > data.salaryMax) {
    ctx.addIssue({
      code: 'custom',
      path: ['salaryMax'],
      message: 'salaryMax must be greater than or equal to salaryMin',
    })
  }
  if (hasAmount && !data.salaryCurrency) {
    ctx.addIssue({ code: 'custom', path: ['salaryCurrency'], message: 'currency is required' })
  }
  if (hasAmount && !data.salaryPeriod) {
    ctx.addIssue({ code: 'custom', path: ['salaryPeriod'], message: 'period is required' })
  }
}

/** POST /jobs/import */
export const importJobSchema = jobFieldsSchema.superRefine(checkSalary)
export type ImportJobInput = z.infer<typeof importJobSchema>

/** PATCH /jobs/:id — partial; `null` clears an optional field. */
export const updateJobSchema = jobFieldsSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, { message: 'Nothing to update' })
export type UpdateJobInput = z.infer<typeof updateJobSchema>

/** Validates the salary of the job as it will be after an update (merged with the stored values). */
export const salaryStateSchema = z
  .object({
    salaryMin: salaryAmount.nullable(),
    salaryMax: salaryAmount.nullable(),
    salaryCurrency: z.string().nullable(),
    salaryPeriod: salaryPeriodSchema.nullable(),
  })
  .superRefine(checkSalary)

// ─── Output ──────────────────────────────────────────────────────────────────────────────

export const companySchema = z.object({ id: z.uuid(), name: z.string() })

export const salarySchema = z.object({
  min: z.number().int().nullable(),
  max: z.number().int().nullable(),
  currency: z.string().length(3),
  period: salaryPeriodSchema,
})

/** A job as shown in lists. */
/** How the application is going (present only for jobs in the user's list). */
export const trackingSchema = z.object({
  status: applicationStatusSchema,
  statusChangedAt: z.iso.datetime(),
  appliedAt: z.iso.datetime().nullable(),
})
export type Tracking = z.infer<typeof trackingSchema>

/** One step of the application history. */
export const applicationEventSchema = z.object({
  id: z.uuid(),
  /** null for the first event: the job entered the list. */
  fromStatus: applicationStatusSchema.nullable(),
  toStatus: applicationStatusSchema,
  createdAt: z.iso.datetime(),
})
export type ApplicationEvent = z.infer<typeof applicationEventSchema>

export const jobSummarySchema = z.object({
  id: z.uuid(),
  title: z.string(),
  company: companySchema,
  locationText: z.string().nullable(),
  countryCode: z.string().nullable(),
  workMode: workModeSchema.nullable(),
  seniority: senioritySchema.nullable(),
  employmentType: employmentTypeSchema.nullable(),
  salary: salarySchema.nullable(),
  status: jobStatusSchema,
  /** In the user's list ("Minhas vagas": saved or imported). */
  inList: z.boolean(),
  /** When the job entered the user's list; null when it is not in the list. */
  addedAt: z.iso.datetime().nullable(),
  /** When the user's saved searches first found it; null for jobs only imported manually. */
  foundAt: z.iso.datetime().nullable(),
  /** The user dismissed it in "Descobrir" ("not interested"). */
  dismissed: z.boolean(),
  /** Technologies the job asks for (skill catalog slugs), most relevant first. */
  skills: z.array(z.string()),
  /** The application (status…); null when the job is not in the user's list. */
  tracking: trackingSchema.nullable(),
  /** Where the job comes from (attribution: "via Remotive"). */
  sources: z.array(z.object({ key: z.string(), name: z.string(), url: z.string().nullable() })),
  /** How well it fits the user's profile, with the reasons; null while the profile is empty. */
  match: matchSchema.nullable(),
  /** Signals about the posting itself (salary, recency, hires from abroad…), the same for everyone. */
  quality: qualitySchema,
})
export type JobSummary = z.infer<typeof jobSummarySchema>

/** A job with every detail (GET /jobs/:id). */
export const jobDetailSchema = jobSummarySchema.extend({
  description: z.string(),
  applyUrl: z.string().nullable(),
  postedAt: z.iso.datetime().nullable(),
  firstSeenAt: z.iso.datetime(),
  /** Manually imported by the current user, so it can be edited. */
  editable: z.boolean(),
  /** The user's notes about this application (only for jobs in their list). */
  notes: z.string().nullable(),
  /** Status changes, oldest first (empty when the job is not in the list). */
  history: z.array(applicationEventSchema),
})
export type JobDetail = z.infer<typeof jobDetailSchema>

// ─── Listing / pagination ────────────────────────────────────────────────────────────────

/**
 * Where a page ended: the sort values of its last job, then its id ("<date>_<id>", or
 * "<score>_<quality>_<date>_<id>" by match). A position, not just the id, because that job can
 * leave the list before the next page is asked for (removed, dismissed, another status).
 */
export const pageCursorSchema = z
  .string()
  .max(120)
  .regex(
    /^(-?\d+(\.\d+)?_-?\d+(\.\d+)?_)?\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z_[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/,
    'Invalid cursor',
  )
  .refine((value) => !Number.isNaN(Date.parse(value.split('_').at(-2) ?? '')), 'Invalid cursor')

export const listJobsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  /** `nextCursor` from the previous page. */
  cursor: pageCursorSchema.optional(),
})
export type ListJobsQuery = z.infer<typeof listJobsQuerySchema>

export const jobListResponseSchema = z.object({
  items: z.array(jobSummarySchema),
  /** Pass as `cursor` to fetch the next page; null when there are no more items. */
  nextCursor: z.string().nullable(),
})
export type JobListResponse = z.infer<typeof jobListResponseSchema>

export const jobIdParamsSchema = z.object({ id: z.uuid() })

/**
 * PATCH /jobs/:id/tracking — changes the application. Setting a status adds the job to the list
 * if needed ("Candidatei" in "Descobrir"). `null` clears notes or the applied date.
 */
export const updateTrackingSchema = z
  .object({
    status: applicationStatusSchema.optional(),
    notes: z.string().trim().max(10_000).nullable().optional(),
    appliedAt: z.iso.datetime().nullable().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, { message: 'Nothing to update' })
export type UpdateTrackingInput = z.infer<typeof updateTrackingSchema>
