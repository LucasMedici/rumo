import type { HimalayasOptions } from '@rumo/contracts'
import { describe, expect, it, vi } from 'vitest'
import type { HttpClient } from '../../../../infra/http/http-client.js'
import { sourceJobSchema } from '../../../jobs/domain/source-job.js'
import type { FetchQuery, RawPosting } from '../../core/adapter.js'
import fixture from './__fixtures__/search-response.json' with { type: 'json' }
import { createHimalayasAdapter, searchQueries } from './himalayas.adapter.js'

const adapter = createHimalayasAdapter({ pauseMs: 0 })
const jobs = fixture.jobs

function httpReturning(...pages: unknown[]) {
  const getJson = vi.fn(
    async (_url: string | URL, _init?: { headers?: Record<string, string> }) =>
      pages.shift() ?? { jobs: [] },
  )
  return { http: { getJson } satisfies HttpClient, getJson }
}

async function collect(iterable: AsyncIterable<RawPosting>) {
  const items: RawPosting[] = []
  for await (const item of iterable) items.push(item)
  return items
}

const query = (terms: string[], postedAfter: Date | null = null): FetchQuery<HimalayasOptions> => ({
  terms,
  options: [{}],
  postedAfter,
})
const params = (url: unknown) => Object.fromEntries(new URL(String(url)).searchParams)

describe('searchQueries', () => {
  it('skips terms covered by a shorter one and duplicates', () => {
    expect(
      searchQueries([
        'node.js',
        'node',
        'Node JS',
        'nodejs',
        'forward-deployed',
        'forward deployed',
      ]),
    ).toEqual(['node', 'nodejs', 'forward deployed'])
    expect(searchQueries(['ai engineer', 'applied ai engineer', 'gen ai engineer'])).toEqual([
      'ai engineer',
    ])
  })

  it('without terms, asks for the most recent jobs', () => {
    expect(searchQueries([])).toEqual([null])
  })
})

describe('himalayas adapter: fetch', () => {
  it('searches each term for jobs open to Brazil, most recent first, page by page', async () => {
    const { http, getJson } = httpReturning(fixture, { jobs: [] })
    const report = vi.fn()

    const postings = await collect(adapter.fetch(query(['forward deployed']), { http, report }))

    expect(params(getJson.mock.calls[0]?.[0])).toEqual({
      q: 'forward deployed',
      country: 'Brazil',
      sort: 'recent',
      page: '1',
    })
    expect(params(getJson.mock.calls[1]?.[0]).page).toBe('2')
    expect(getJson).toHaveBeenCalledTimes(2) // stops at the first empty page
    expect(postings.map((p) => p.externalId)).toEqual(jobs.map((job) => job.guid))
    expect(report.mock.calls.map(([stage]) => stage)).toEqual([
      '“forward deployed” · página 1',
      '“forward deployed” · página 2',
    ])
    expect(getJson.mock.calls[0]?.[1]?.headers?.Authorization).toBeUndefined()
  })

  it('does not repeat a job found by two terms', async () => {
    const { http } = httpReturning(fixture, { jobs: [] }, fixture, { jobs: [] })

    const postings = await collect(
      adapter.fetch(query(['fde', 'java']), { http, report: () => {} }),
    )

    expect(postings).toHaveLength(jobs.length)
  })

  it('stops paging a term once jobs are older than the retention limit', async () => {
    const oldPage = {
      jobs: [{ ...jobs[0], guid: 'https://himalayas.app/companies/x/jobs/old', pubDate: 1 }],
    }
    const { http, getJson } = httpReturning(oldPage, fixture)

    const postings = await collect(
      adapter.fetch(query(['java'], new Date('2026-01-01')), { http, report: () => {} }),
    )

    expect(postings).toEqual([])
    expect(getJson).toHaveBeenCalledOnce()
  })

  it('sends the API key when configured', async () => {
    const { http, getJson } = httpReturning({ jobs: [] })

    await collect(
      createHimalayasAdapter({ apiKey: 'hk_test', pauseMs: 0 }).fetch(query(['java']), {
        http,
        report: () => {},
      }),
    )

    expect(getJson.mock.calls[0]?.[1]?.headers?.Authorization).toBe('Bearer hk_test')
  })
})

describe('himalayas adapter: normalize (real payloads, 2026-11-29)', () => {
  const normalize = (index: number) =>
    sourceJobSchema.parse(
      adapter.normalize({ externalId: jobs[index]?.guid ?? '', payload: jobs[index] }),
    )

  it('links to the job on Himalayas and applies through applicationLink, unchanged', () => {
    const job = normalize(0)
    expect(job.sourceUrl).toBe(jobs[0]?.guid)
    expect(job.applyUrl).toBe(jobs[0]?.applicationLink)
    expect(job.workMode).toBe('remote')
  })

  it('maps a worldwide job with a yearly salary in USD', () => {
    expect(normalize(0)).toMatchObject({
      title: 'Forward Deployed Engineer',
      locationText: 'Worldwide',
      countryCode: null,
      seniority: 'mid',
      employmentType: 'full_time',
      salary: { min: 150_000, max: 250_000, currency: 'USD', period: 'year' },
    })
  })

  it('a job only for Brazil is located in Brazil', () => {
    expect(normalize(1)).toMatchObject({ locationText: 'Brazil', countryCode: 'BR' })
  })

  it('summarizes long country lists and maps contractors', () => {
    expect(normalize(2)).toMatchObject({
      locationText: '56 países, incluindo Brasil',
      countryCode: null,
      employmentType: 'contract',
    })
  })

  it('keeps monthly and hourly salaries in their period', () => {
    expect(normalize(3).salary).toEqual({ min: 5000, max: 9500, currency: 'USD', period: 'month' })
    expect(normalize(4)).toMatchObject({
      employmentType: 'part_time',
      salary: { min: 45, max: 80, currency: 'USD', period: 'hour' },
    })
  })

  it('leaves seniority unknown when Himalayas lists several levels and the title does not say', () => {
    expect(normalize(5).seniority).toBeNull() // "AI Security Engineer": Mid-level and Senior
  })

  it('stores plain text and the publication and expiry dates', () => {
    const job = normalize(1)
    expect(job.description).not.toMatch(/<\/?[a-z]/i)
    expect(job.postedAt).toEqual(new Date((jobs[1]?.pubDate ?? 0) * 1000))
    expect(job.expiresAt).toEqual(new Date((jobs[1]?.expiryDate ?? 0) * 1000))
  })
})
