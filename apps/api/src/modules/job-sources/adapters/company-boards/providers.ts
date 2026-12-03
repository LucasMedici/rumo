import { z } from 'zod'
import { htmlToPlainText } from '../../../jobs/domain/html-to-text.js'
import { countryFromLocation, countryMentioned } from '../../../jobs/domain/location.js'
import type { NormalizedPosting } from '../../core/adapter.js'

/** What every provider gives us about a job, before Rumo's common rules (seniority, company…). */
export type ProviderJob = Pick<
  NormalizedPosting,
  | 'title'
  | 'description'
  | 'sourceUrl'
  | 'applyUrl'
  | 'locationText'
  | 'countryCode'
  | 'workMode'
  | 'employmentType'
  | 'salary'
  | 'postedAt'
>

export type Provider = {
  /** The public board endpoint (meant for companies to embed their own job board). */
  url(board: string): string
  /** A lighter request listing the same jobs (no descriptions), to check a company quickly. */
  checkUrl(board: string): string
  /** The company's job board page, for people. */
  pageUrl(board: string): string
  /** Where the provider tells the company's official name (when it does). */
  nameUrl?(board: string): string
  name?(response: unknown): string | null
  /** The jobs in the response (unknown items: each one is validated on its own). */
  jobs(response: unknown): unknown[]
  /** The job's id inside the board. */
  id(job: unknown): string
  parse(job: unknown): ProviderJob
}

const remoteIn = (text: string | null | undefined) =>
  text && /\bremot/i.test(text) ? 'remote' : null
const date = (value: string | number | null | undefined) => {
  if (value === null || value === undefined) return null
  const parsed = new Date(value)
  return Number.isNaN(parsed.getTime()) ? null : parsed
}

// ─── Greenhouse ──────────────────────────────────────────────────────────────────────────

const greenhouseJob = z.object({
  id: z.number(),
  title: z.string().trim().min(1),
  absolute_url: z.url(),
  location: z.object({ name: z.string().nullish() }).nullish(),
  content: z.string().nullish(),
  first_published: z.string().nullish(),
  updated_at: z.string().nullish(),
})

/** Greenhouse sends the description as escaped HTML ("&lt;p&gt;…"). */
function unescapeHtml(text: string): string {
  return text
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&')
}

export const greenhouse: Provider = {
  url: (board) => `https://boards-api.greenhouse.io/v1/boards/${board}/jobs?content=true`,
  checkUrl: (board) => `https://boards-api.greenhouse.io/v1/boards/${board}/jobs`,
  pageUrl: (board) => `https://job-boards.greenhouse.io/${board}`,
  nameUrl: (board) => `https://boards-api.greenhouse.io/v1/boards/${board}`,
  name: (response) => {
    const name = (response as { name?: unknown } | null)?.name
    return typeof name === 'string' && name.trim() ? name.trim() : null
  },
  jobs: (response) => z.object({ jobs: z.array(z.unknown()) }).parse(response).jobs,
  id: (job) => String((job as { id?: unknown }).id ?? ''),
  parse(raw) {
    const job = greenhouseJob.parse(raw)
    const location = job.location?.name?.trim() || null
    return {
      title: job.title,
      description: htmlToPlainText(unescapeHtml(job.content ?? '')),
      sourceUrl: job.absolute_url,
      applyUrl: job.absolute_url,
      locationText: location,
      countryCode: countryMentioned(location),
      workMode: remoteIn(location), // the board API doesn't say on-site vs hybrid
      employmentType: null,
      salary: null, // pay ranges only appear inside the description
      postedAt: date(job.first_published ?? job.updated_at),
    }
  },
}

// ─── Lever ───────────────────────────────────────────────────────────────────────────────

const leverJob = z.object({
  id: z.string(),
  text: z.string().trim().min(1),
  hostedUrl: z.url(),
  applyUrl: z.url().nullish(),
  country: z.string().nullish(),
  workplaceType: z.string().nullish(),
  createdAt: z.number().nullish(),
  descriptionPlain: z.string().nullish(),
  additionalPlain: z.string().nullish(),
  lists: z.array(z.object({ text: z.string(), content: z.string() })).nullish(),
  categories: z
    .object({ location: z.string().nullish(), commitment: z.string().nullish() })
    .nullish(),
  salaryRange: z
    .object({
      min: z.number().nullish(),
      max: z.number().nullish(),
      currency: z.string().nullish(),
      interval: z.string().nullish(),
    })
    .nullish(),
})

const LEVER_WORK_MODES: Record<string, NormalizedPosting['workMode']> = {
  remote: 'remote',
  hybrid: 'hybrid',
  onsite: 'onsite',
}
const LEVER_INTERVALS: Record<string, 'hour' | 'month' | 'year'> = {
  'per-hour-wage': 'hour',
  'per-month-salary': 'month',
  'per-year-salary': 'year',
}

export const lever: Provider = {
  url: (board) => `https://api.lever.co/v0/postings/${board}?mode=json`,
  checkUrl: (board) => `https://api.lever.co/v0/postings/${board}?mode=json`,
  pageUrl: (board) => `https://jobs.lever.co/${board}`,
  jobs: (response) => z.array(z.unknown()).parse(response),
  id: (job) => String((job as { id?: unknown }).id ?? ''),
  parse(raw) {
    const job = leverJob.parse(raw)
    const location = job.categories?.location?.trim() || null
    const lists = (job.lists ?? [])
      .map((list) => `${list.text}\n${htmlToPlainText(list.content)}`)
      .join('\n\n')
    const range = job.salaryRange
    const period = LEVER_INTERVALS[range?.interval ?? '']
    const currency = range?.currency?.toUpperCase()
    return {
      title: job.text,
      description: [job.descriptionPlain, lists, job.additionalPlain]
        .map((part) => part?.trim())
        .filter(Boolean)
        .join('\n\n'),
      sourceUrl: job.hostedUrl,
      applyUrl: job.applyUrl ?? job.hostedUrl,
      locationText: location,
      countryCode:
        job.country && /^[A-Z]{2}$/.test(job.country) ? job.country : countryMentioned(location),
      workMode: LEVER_WORK_MODES[job.workplaceType ?? ''] ?? remoteIn(location),
      employmentType: employmentTypeFrom(job.categories?.commitment),
      salary:
        period && currency && (range?.min || range?.max)
          ? {
              min: range?.min ? Math.round(range.min) : null,
              max: range?.max ? Math.round(range.max) : null,
              currency,
              period,
            }
          : null,
      postedAt: date(job.createdAt),
    }
  },
}

// ─── Ashby ───────────────────────────────────────────────────────────────────────────────

const ashbyComponent = z.object({
  compensationType: z.string().nullish(),
  interval: z.string().nullish(),
  currencyCode: z.string().nullish(),
  minValue: z.number().nullish(),
  maxValue: z.number().nullish(),
})

const ashbyJob = z.object({
  id: z.string(),
  title: z.string().trim().min(1),
  jobUrl: z.url(),
  applyUrl: z.url().nullish(),
  location: z.string().nullish(),
  workplaceType: z.string().nullish(),
  isRemote: z.boolean().nullish(),
  employmentType: z.string().nullish(),
  publishedAt: z.string().nullish(),
  descriptionHtml: z.string().nullish(),
  descriptionPlain: z.string().nullish(),
  address: z
    .object({ postalAddress: z.object({ addressCountry: z.string().nullish() }).nullish() })
    .nullish(),
  compensation: z
    .object({
      summaryComponents: z.array(ashbyComponent).nullish(),
      compensationTiers: z
        .array(z.object({ components: z.array(ashbyComponent).nullish() }))
        .nullish(),
    })
    .nullish(),
})

const ASHBY_WORK_MODES: Record<string, NormalizedPosting['workMode']> = {
  Remote: 'remote',
  Hybrid: 'hybrid',
  OnSite: 'onsite',
}
const ASHBY_EMPLOYMENT: Record<string, NormalizedPosting['employmentType']> = {
  FullTime: 'full_time',
  PartTime: 'part_time',
  Contract: 'contract',
  Intern: 'internship',
  Temporary: 'temporary',
}
const ASHBY_INTERVALS: Record<string, 'hour' | 'month' | 'year'> = {
  '1 HOUR': 'hour',
  '1 MONTH': 'month',
  '1 YEAR': 'year',
}

export const ashby: Provider = {
  url: (board) => `https://api.ashbyhq.com/posting-api/job-board/${board}?includeCompensation=true`,
  checkUrl: (board) => `https://api.ashbyhq.com/posting-api/job-board/${board}`,
  pageUrl: (board) => `https://jobs.ashbyhq.com/${board}`,
  jobs: (response) => z.object({ jobs: z.array(z.unknown()) }).parse(response).jobs,
  id: (job) => String((job as { id?: unknown }).id ?? ''),
  parse(raw) {
    const job = ashbyJob.parse(raw)
    const location = job.location?.trim() || null
    const country = job.address?.postalAddress?.addressCountry
    const salary = [
      ...(job.compensation?.summaryComponents ?? []),
      ...(job.compensation?.compensationTiers ?? []).flatMap((tier) => tier.components ?? []),
    ].find((component) => component.compensationType === 'Salary')
    const period = ASHBY_INTERVALS[salary?.interval ?? '']
    const currency = salary?.currencyCode?.toUpperCase()
    return {
      title: job.title,
      description: job.descriptionPlain?.trim() || htmlToPlainText(job.descriptionHtml ?? ''),
      sourceUrl: job.jobUrl,
      applyUrl: job.applyUrl ?? job.jobUrl,
      locationText: location,
      countryCode: countryFromLocation(country) ?? countryMentioned(location),
      workMode:
        ASHBY_WORK_MODES[job.workplaceType ?? ''] ?? (job.isRemote ? 'remote' : remoteIn(location)),
      employmentType: ASHBY_EMPLOYMENT[job.employmentType ?? ''] ?? null,
      salary:
        period && currency && (salary?.minValue || salary?.maxValue)
          ? {
              min: salary?.minValue ? Math.round(salary.minValue) : null,
              max: salary?.maxValue ? Math.round(salary.maxValue) : null,
              currency,
              period,
            }
          : null,
      postedAt: date(job.publishedAt),
    }
  },
}

export const providers: Record<string, Provider> = { greenhouse, lever, ashby }

function employmentTypeFrom(
  commitment: string | null | undefined,
): NormalizedPosting['employmentType'] {
  const text = commitment?.toLowerCase() ?? ''
  if (/full[- ]?time/.test(text)) return 'full_time'
  if (/part[- ]?time/.test(text)) return 'part_time'
  if (/contract/.test(text)) return 'contract'
  if (/intern/.test(text)) return 'internship'
  if (/temp/.test(text)) return 'temporary'
  return null
}
