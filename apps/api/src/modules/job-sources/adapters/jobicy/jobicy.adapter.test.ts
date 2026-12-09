import type { JobicyOptions } from '@rumo/contracts'
import { describe, expect, it, vi } from 'vitest'
import type { HttpClient } from '../../../../infra/http/http-client.js'
import { sourceJobSchema } from '../../../jobs/domain/source-job.js'
import type { FetchQuery, RawPosting } from '../../core/adapter.js'
import fixture from './__fixtures__/jobs-response.json' with { type: 'json' }
import { createJobicyAdapter } from './jobicy.adapter.js'

const adapter = createJobicyAdapter({ pauseMs: 0 })
const jobs = fixture.jobs

function httpReturning(...pages: unknown[]) {
  const getJson = vi.fn(async (_url: string | URL) => pages.shift() ?? { jobs: [] })
  return { http: { getJson } satisfies HttpClient, getJson }
}

async function collect(iterable: AsyncIterable<RawPosting>) {
  const items: RawPosting[] = []
  for await (const item of iterable) items.push(item)
  return items
}

const query = (postedAfter: Date | null = null): FetchQuery<JobicyOptions> => ({
  terms: ['node'],
  options: [{}],
  postedAfter,
})
const params = (url: unknown) => Object.fromEntries(new URL(String(url)).searchParams)
const byId = (id: number) => {
  const job = jobs.find((item) => item.id === id)
  if (!job) throw new Error(`job ${id} not in the fixture`)
  return adapter.normalize({ externalId: String(id), payload: job })
}

describe('jobicy adapter: fetch', () => {
  it('asks once for the jobs open to Latin America and follows the cursor', async () => {
    const { http, getJson } = httpReturning(
      { jobs: jobs.slice(0, 3), hasMore: true, nextCursor: 'abc' },
      { jobs: jobs.slice(3), hasMore: false, nextCursor: null },
    )
    const items = await collect(adapter.fetch(query(), { http, report: () => {} }))

    expect(items.map((item) => item.externalId)).toEqual(jobs.map((job) => String(job.id)))
    expect(getJson).toHaveBeenCalledTimes(2)
    expect(params(getJson.mock.calls[0]?.[0])).toEqual({ count: '100', geo: 'latam' })
    expect(params(getJson.mock.calls[1]?.[0])).toEqual({
      count: '100',
      geo: 'latam',
      cursor: 'abc',
    })
  })

  it('skips jobs published before the retention limit', async () => {
    const { http } = httpReturning({ jobs, hasMore: false })
    const items = await collect(
      adapter.fetch(query(new Date('2026-12-06T00:00:00Z')), { http, report: () => {} }),
    )
    expect(items.map((item) => item.externalId)).toEqual(['167990', '159380', '159619', '168112'])
  })
})

describe('jobicy adapter: normalize (real payloads, 2026-12-08)', () => {
  it('links to the listing on Jobicy and applies through it, as the terms ask', () => {
    const job = byId(154409)
    expect(job.sourceUrl).toMatch(/^https:\/\/jobicy\.com\/jobs\/154409-/)
    expect(job.applyUrl).toBe(job.sourceUrl)
    expect(sourceJobSchema.safeParse(job).success).toBe(true)
  })

  it('a job only for Brazil is located in Brazil, with its salary in BRL', () => {
    const job = byId(167990)
    expect(job).toMatchObject({
      locationText: 'Brazil',
      countryCode: 'BR',
      workMode: 'remote',
      seniority: 'manager',
      employmentType: 'full_time',
      salary: { min: 270000, max: 370000, currency: 'BRL', period: 'year' },
    })
  })

  it('LATAM and worldwide jobs have no country', () => {
    expect(byId(154409)).toMatchObject({ locationText: 'LATAM', countryCode: null })
    expect(byId(159380)).toMatchObject({ locationText: 'Worldwide', countryCode: null })
  })

  it('summarizes long country lists and maps contracts and hourly pay', () => {
    expect(byId(159619)).toMatchObject({
      locationText: '43 países, incluindo Brasil',
      employmentType: 'contract',
    })
    expect(byId(159000).salary).toEqual({ min: 50, max: 50, currency: 'USD', period: 'hour' })
  })

  it('reads the level when the title does not say', () => {
    expect(byId(159380).seniority).toBeNull() // "Any"
    expect(byId(149985).seniority).toBe('manager') // the title says "Manager"
  })

  it('stores plain text and the publication and expiry dates', () => {
    const job = byId(159380)
    expect(job.description).not.toMatch(/<[a-z]/i)
    expect(job.postedAt?.toISOString()).toMatch(/^2026-12-07/)
    expect(job.expiresAt?.toISOString()).toMatch(/^2027-01-07/)
  })
})
