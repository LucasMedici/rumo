import { type JobicyOptions, jobicyOptionsSchema } from '@rumo/contracts'
import { z } from 'zod'
import { cleanCompanyDisplayName } from '../../../jobs/domain/company-name.js'
import { htmlToPlainText } from '../../../jobs/domain/html-to-text.js'
import { countryFromLocation, describeCountries } from '../../../jobs/domain/location.js'
import { inferSeniority } from '../../../jobs/domain/seniority.js'
import type { JobSourceAdapter, NormalizedPosting, RawPosting } from '../../core/adapter.js'

const ENDPOINT = 'https://jobicy.com/api/jobs'
/** 100 jobs per page; the API only returns the last 7 days (~250 LATAM jobs in 2026-12). */
const MAX_PAGES = 10
const DEFAULT_PAUSE_MS = 500

const jobSchema = z.object({
  id: z.number().int(),
  url: z.url(),
  jobTitle: z.string().trim().min(1),
  companyName: z.string().trim().min(1),
  jobGeo: z.string().nullish(),
  jobLevel: z.string().nullish(),
  jobType: z.array(z.string()).nullish(),
  jobExcerpt: z.string().nullish(),
  jobDescription: z.string().nullish(),
  salaryMin: z.number().nullish(),
  salaryMax: z.number().nullish(),
  salaryCurrency: z.string().nullish(),
  salaryPeriod: z.string().nullish(),
  pubDate: z.string().nullish(),
  expiryDate: z.string().nullish(),
})
type JobicyJob = z.infer<typeof jobSchema>

const responseSchema = z.object({
  jobs: z.array(z.unknown()).default([]),
  hasMore: z.boolean().nullish(),
  nextCursor: z.string().nullish(),
})

const SENIORITIES: Record<string, NormalizedPosting['seniority']> = {
  'Entry-Level, Junior': 'junior',
  Midweight: 'mid',
  Senior: 'senior',
  Manager: 'manager',
  Director: 'manager',
}

const EMPLOYMENT_TYPES: Record<string, NormalizedPosting['employmentType']> = {
  'Full-Time': 'full_time',
  'Part-Time': 'part_time',
  Contract: 'contract',
  Internship: 'internship',
  Temporary: 'temporary',
}

const SALARY_PERIODS: Record<string, 'hour' | 'month' | 'year'> = {
  hourly: 'hour',
  monthly: 'month',
  yearly: 'year',
}

/**
 * Jobicy public Jobs API (remote jobs from the last 7 days; no key). Terms (jobi.cy/apidocs, "Fair
 * use"): use in our own products without asking; credit Jobicy as the source with a link; every
 * Apply goes to the `url` of the feed (the public API returns the Jobicy listing); don't present
 * the jobs as our own; start a pass at most once per hour, following the cursor sequentially;
 * 30 requests/s per IP. Storing is allowed, with closed or expired jobs marked as unavailable.
 */
export function createJobicyAdapter({
  pauseMs = DEFAULT_PAUSE_MS,
}: {
  pauseMs?: number
} = {}): JobSourceAdapter<JobicyOptions> {
  return {
    key: 'jobicy',
    optionsSchema: jobicyOptionsSchema,
    normalizationVersion: 2,
    minIntervalMs: 60 * 60 * 1000, // the terms ask for one pass per hour at most

    async *fetch(query, { http, report }) {
      let cursor: string | null = null
      for (let page = 1; page <= MAX_PAGES; page++) {
        if (page > 1) await sleep(pauseMs)
        report(`vagas abertas à América Latina · página ${page}`)

        const url = new URL(ENDPOINT)
        url.searchParams.set('count', '100')
        // LATAM covers the Brazil-only jobs and the "Anywhere" ones too. The search terms are
        // applied by the central filter: one pass brings every job of the week.
        url.searchParams.set('geo', 'latam')
        if (cursor) url.searchParams.set('cursor', cursor)
        const response = responseSchema.parse(await http.getJson(url))

        for (const item of response.jobs) {
          const job = item as Partial<JobicyJob>
          if (typeof job.id !== 'number') continue
          if (query.postedAfter && job.pubDate && new Date(job.pubDate) < query.postedAfter) {
            continue
          }
          yield { externalId: String(job.id), payload: item }
        }
        if (!response.hasMore || !response.nextCursor) return
        cursor = response.nextCursor
      }
    },

    normalize(posting: RawPosting): NormalizedPosting {
      const job = jobSchema.parse(posting.payload)
      const countries = (job.jobGeo ?? '')
        .split(',')
        .map((place) => place.trim())
        .filter(Boolean)
      const worldwide = countries.length === 0 || countries.includes('Anywhere')

      return {
        title: job.jobTitle.replace(/\s+/g, ' '),
        companyName: cleanCompanyDisplayName(job.companyName),
        description:
          htmlToPlainText(job.jobDescription ?? '') || job.jobExcerpt?.trim() || job.jobTitle,
        sourceUrl: job.url, // the job's page on Jobicy (attribution)
        applyUrl: job.url, // the terms send every Apply to the feed's url
        locationText: worldwide ? 'Worldwide' : describeCountries(countries),
        countryCode: countries.length === 1 ? countryFromLocation(countries[0]) : null,
        workMode: 'remote', // Jobicy only lists remote jobs
        seniority: inferSeniority(job.jobTitle) ?? SENIORITIES[job.jobLevel ?? ''] ?? null,
        employmentType:
          (job.jobType ?? []).length === 1
            ? (EMPLOYMENT_TYPES[job.jobType?.[0] ?? ''] ?? null)
            : null,
        salary: salaryFrom(job),
        postedAt: dateOrNull(job.pubDate),
        expiresAt: dateOrNull(job.expiryDate),
      }
    },
  }
}

function salaryFrom(job: JobicyJob): NormalizedPosting['salary'] {
  const period = SALARY_PERIODS[job.salaryPeriod ?? '']
  const currency = job.salaryCurrency?.trim().toUpperCase()
  const min = job.salaryMin ? Math.round(job.salaryMin) : null
  const max = job.salaryMax ? Math.round(job.salaryMax) : null
  if (!period || !currency || !/^[A-Z]{3}$/.test(currency) || (min === null && max === null)) {
    return null
  }
  return { min, max, currency, period }
}

function dateOrNull(value: string | null | undefined): Date | null {
  if (!value) return null
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

const sleep = (ms: number) =>
  ms > 0 ? new Promise((resolve) => setTimeout(resolve, ms)) : Promise.resolve()
