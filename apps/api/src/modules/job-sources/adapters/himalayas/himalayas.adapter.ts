import { type HimalayasOptions, himalayasOptionsSchema } from '@rumo/contracts'
import { z } from 'zod'
import { cleanCompanyDisplayName } from '../../../jobs/domain/company-name.js'
import { htmlToPlainText } from '../../../jobs/domain/html-to-text.js'
import { countryFromLocation } from '../../../jobs/domain/location.js'
import { inferSeniority } from '../../../jobs/domain/seniority.js'
import type { JobSourceAdapter, NormalizedPosting, RawPosting } from '../../core/adapter.js'

const ENDPOINT = 'https://himalayas.app/jobs/api/search'
/** Pages of 20 jobs: the 100 most recent per term (spreads the requests across terms). */
const MAX_PAGES_PER_QUERY = 5
/** Courtesy limit per run (the API has no published limit without a key). */
const MAX_REQUESTS = 150
const DEFAULT_PAUSE_MS = 500

const jobSchema = z.object({
  guid: z.url(),
  title: z.string().trim().min(1),
  companyName: z.string().trim().min(1),
  excerpt: z.string().nullish(),
  description: z.string().nullish(),
  employmentType: z.string().nullish(),
  seniority: z.array(z.string()).nullish(),
  minSalary: z.number().nullish(),
  maxSalary: z.number().nullish(),
  currency: z.string().nullish(),
  salaryPeriod: z.string().nullish(),
  locationRestrictions: z.array(z.string()).nullish(),
  pubDate: z.number().nullish(),
  expiryDate: z.number().nullish(),
  applicationLink: z.url(),
})
type HimalayasJob = z.infer<typeof jobSchema>

const responseSchema = z.object({ jobs: z.array(z.unknown()) })

const SENIORITIES: Record<string, NormalizedPosting['seniority']> = {
  'Entry-level': 'junior',
  'Mid-level': 'mid',
  Senior: 'senior',
  Manager: 'manager',
  Director: 'manager',
  Executive: 'manager',
}

const EMPLOYMENT_TYPES: Record<string, NormalizedPosting['employmentType']> = {
  'Full Time': 'full_time',
  'Part Time': 'part_time',
  Contractor: 'contract',
  Temporary: 'temporary',
  Intern: 'internship',
}

/** Weekly/fortnightly salaries have no equivalent period in Rumo: left out. */
const SALARY_PERIODS: Record<string, 'hour' | 'month' | 'year'> = {
  hourly: 'hour',
  monthly: 'month',
  annual: 'year',
}

/**
 * Himalayas public jobs API (remote jobs, ~118k). Terms (himalayas.app/terms#api): personal and
 * commercial use allowed; every Apply must use `applicationLink` unchanged; identify Himalayas as
 * the source with a visible link to the job on Himalayas; show the jobs only in our own app (never
 * pass them on to other job boards, aggregators or search engines); cache, respect the limits and
 * remove jobs once they expire (`expiryDate`).
 */
export function createHimalayasAdapter({
  apiKey,
  pauseMs = DEFAULT_PAUSE_MS,
}: {
  apiKey?: string | undefined
  pauseMs?: number
} = {}): JobSourceAdapter<HimalayasOptions> {
  const headers: Record<string, string> = apiKey ? { Authorization: `Bearer ${apiKey}` } : {}

  return {
    key: 'himalayas',
    optionsSchema: himalayasOptionsSchema,
    normalizationVersion: 1,
    minIntervalMs: 60 * 60 * 1000, // responses are cached for an hour or more

    async *fetch(query, { http, report }) {
      const seen = new Set<string>()
      let requests = 0

      for (const q of searchQueries(query.terms)) {
        for (let page = 1; page <= MAX_PAGES_PER_QUERY; page++) {
          if (requests >= MAX_REQUESTS) return
          if (requests > 0) await sleep(pauseMs)
          report(q ? `“${q}” · página ${page}` : `vagas recentes · página ${page}`)

          const url = new URL(ENDPOINT)
          if (q) url.searchParams.set('q', q)
          // Jobs open to people in Brazil: Brazil-only and remote worldwide/LATAM ones.
          url.searchParams.set('country', 'Brazil')
          url.searchParams.set('sort', 'recent')
          url.searchParams.set('page', String(page))
          requests++
          const { jobs } = responseSchema.parse(await http.getJson(url, { headers }))
          if (jobs.length === 0) break // pages may hold fewer than 20: stop only when empty

          let reachedOldJobs = false
          for (const item of jobs) {
            const job = item as Partial<HimalayasJob>
            if (!job.guid || seen.has(job.guid)) continue // the same job found by another term
            // Most recent first: once jobs are older than the retention limit, the rest are too.
            if (
              query.postedAfter &&
              job.pubDate &&
              job.pubDate * 1000 < query.postedAfter.getTime()
            ) {
              reachedOldJobs = true
              continue
            }
            seen.add(job.guid)
            yield { externalId: job.guid, payload: item }
          }
          if (reachedOldJobs) break
        }
      }
    },

    normalize(posting: RawPosting): NormalizedPosting {
      const job = jobSchema.parse(posting.payload)
      const countries = job.locationRestrictions ?? []

      return {
        title: job.title.replace(/\s+/g, ' '),
        companyName: cleanCompanyDisplayName(job.companyName),
        description: htmlToPlainText(job.description ?? '') || job.excerpt?.trim() || job.title,
        sourceUrl: job.guid, // the job's page on Himalayas (attribution)
        applyUrl: job.applicationLink, // unchanged, as the terms require
        locationText: describeCountries(countries),
        countryCode: countries.length === 1 ? countryFromLocation(countries[0]) : null,
        workMode: 'remote', // Himalayas only lists remote jobs
        seniority: inferSeniority(job.title) ?? seniorityFrom(job.seniority ?? []),
        employmentType: EMPLOYMENT_TYPES[job.employmentType ?? ''] ?? null,
        salary: salaryFrom(job),
        postedAt: job.pubDate ? new Date(job.pubDate * 1000) : null,
        expiresAt: job.expiryDate ? new Date(job.expiryDate * 1000) : null,
      }
    },
  }
}

/**
 * One query per term, skipping terms already covered by a shorter one (Himalayas matches words
 * in the title and text, so "node" already brings "node.js" jobs). No terms → recent jobs.
 */
export function searchQueries(terms: string[]): (string | null)[] {
  const words = (term: string) =>
    term
      .toLowerCase()
      .split(/[^\p{Letter}\p{Number}#+]+/u)
      .filter(Boolean)
  const unique = [...new Map(terms.map((term) => [words(term).join(' '), term])).entries()]
    .filter(([key]) => key.length > 0)
    .sort(([a], [b]) => a.split(' ').length - b.split(' ').length)

  const kept: string[][] = []
  for (const [key] of unique) {
    const candidate = key.split(' ')
    const covered = kept.some((shorter) => containsSequence(candidate, shorter))
    if (!covered) kept.push(candidate)
  }
  return kept.length > 0 ? kept.map((term) => term.join(' ')) : [null]
}

function containsSequence(words: string[], part: string[]): boolean {
  for (let start = 0; start + part.length <= words.length; start++) {
    if (part.every((word, offset) => words[start + offset] === word)) return true
  }
  return false
}

/** "Worldwide", "Brazil", "Argentina, Brazil" or "56 países, incluindo Brasil". */
function describeCountries(countries: string[]): string {
  if (countries.length === 0) return 'Worldwide'
  if (countries.length <= 4) return countries.join(', ')
  return countries.includes('Brazil')
    ? `${countries.length} países, incluindo Brasil`
    : `${countries.length} países`
}

/** Several levels ("Mid-level, Senior") are ambiguous: unknown (the search filters keep it). */
function seniorityFrom(levels: string[]): NormalizedPosting['seniority'] {
  return levels.length === 1 ? (SENIORITIES[levels[0] ?? ''] ?? null) : null
}

function salaryFrom(job: HimalayasJob): NormalizedPosting['salary'] {
  const period = SALARY_PERIODS[job.salaryPeriod ?? 'annual']
  const currency = job.currency?.trim().toUpperCase()
  const min = job.minSalary ? Math.round(job.minSalary) : null
  const max = job.maxSalary ? Math.round(job.maxSalary) : null
  if (!period || !currency || !/^[A-Z]{3}$/.test(currency) || (min === null && max === null)) {
    return null
  }
  return { min, max, currency, period }
}

const sleep = (ms: number) =>
  ms > 0 ? new Promise((resolve) => setTimeout(resolve, ms)) : Promise.resolve()
