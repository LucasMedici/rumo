import type { CompanyBoardsOptions } from '@rumo/contracts'
import { describe, expect, it, vi } from 'vitest'
import { type HttpClient, HttpError } from '../../../../infra/http/http-client.js'
import type { BoardInfo } from '../../../company-boards/company-board-directory.js'
import { sourceJobSchema } from '../../../jobs/domain/source-job.js'
import type { FetchQuery, RawPosting } from '../../core/adapter.js'
import ashbyFixture from './__fixtures__/ashby-job-board.json' with { type: 'json' }
import greenhouseFixture from './__fixtures__/greenhouse-jobs.json' with { type: 'json' }
import leverFixture from './__fixtures__/lever-postings.json' with { type: 'json' }
import { createCompanyBoardsAdapter, titleize } from './company-boards.adapter.js'

/** The boards "Empresas" knows (the directory reads them from the database). */
const known: BoardInfo[] = [
  { id: 'ashby:openai', provider: 'ashby', slug: 'openai', name: 'OpenAI', countryCode: null },
  {
    id: 'greenhouse:anthropic',
    provider: 'greenhouse',
    slug: 'anthropic',
    name: 'Anthropic',
    countryCode: null,
  },
  {
    id: 'lever:palantir',
    provider: 'lever',
    slug: 'palantir',
    name: 'Palantir',
    countryCode: null,
  },
  { id: 'greenhouse:vtex', provider: 'greenhouse', slug: 'vtex', name: 'VTEX', countryCode: 'BR' },
]
const directory = {
  describe: vi.fn(async (ids: string[]) =>
    ids.flatMap((id) => known.filter((board) => board.id === id)),
  ),
}
const adapter = createCompanyBoardsAdapter({ directory, pauseMs: 0 })

async function collect(iterable: AsyncIterable<RawPosting>) {
  const items: RawPosting[] = []
  for await (const item of iterable) items.push(item)
  return items
}

const query = (...boards: CompanyBoardsOptions['boards'][]): FetchQuery<CompanyBoardsOptions> => ({
  terms: ['engineer'],
  options: boards.map((list) => ({ mode: 'selected' as const, boards: list })),
  postedAfter: new Date('2026-11-01'),
})

const normalize = (board: string, job: unknown, company?: string, country: string | null = null) =>
  sourceJobSchema.parse(
    adapter.normalize({ externalId: 'x', payload: { board, company, country, job } }),
  )

describe('company boards adapter: fetch', () => {
  it('fetches the union of the boards of every search, once each, in the order asked', async () => {
    const responses: Record<string, unknown> = {
      'boards-api.greenhouse.io': greenhouseFixture,
      'api.ashbyhq.com': ashbyFixture,
      'api.lever.co': leverFixture,
    }
    const getJson = vi.fn(async (url: string | URL) => responses[new URL(String(url)).host])
    const report = vi.fn()

    const postings = await collect(
      adapter.fetch(
        query(['greenhouse:anthropic', 'lever:palantir'], ['ashby:openai', 'greenhouse:anthropic']),
        {
          http: { getJson },
          report,
        },
      ),
    )

    expect(directory.describe).toHaveBeenCalledWith([
      'greenhouse:anthropic',
      'lever:palantir',
      'ashby:openai',
    ])
    expect(getJson.mock.calls.map(([url]) => String(url))).toEqual([
      'https://boards-api.greenhouse.io/v1/boards/anthropic/jobs?content=true',
      'https://api.lever.co/v0/postings/palantir?mode=json',
      'https://api.ashbyhq.com/posting-api/job-board/openai?includeCompensation=true',
    ])
    expect(report.mock.calls.map(([stage]) => stage)).toEqual([
      'Anthropic (1 de 3)',
      'Palantir (2 de 3)',
      'OpenAI (3 de 3)',
    ])
    expect(postings).toHaveLength(
      ashbyFixture.jobs.length + greenhouseFixture.jobs.length + leverFixture.length,
    )
    expect(postings[0]?.externalId).toBe(`greenhouse:anthropic:${greenhouseFixture.jobs[0]?.id}`)
    expect(postings[0]?.payload).toMatchObject({
      board: 'greenhouse:anthropic',
      company: 'Anthropic',
      country: null,
    })
  })

  it('skips a board that no longer exists (404) and keeps going', async () => {
    const getJson = vi.fn(async (url: string | URL) => {
      if (String(url).includes('greenhouse')) {
        throw new HttpError('Not Found', 404, String(url))
      }
      return leverFixture
    })

    const postings = await collect(
      adapter.fetch(query(['greenhouse:vtex', 'lever:palantir']), {
        http: { getJson } satisfies HttpClient,
        report: () => {},
      }),
    )

    expect(postings).toHaveLength(leverFixture.length)
  })

  it('fails the run on other errors (e.g. the network is down)', async () => {
    const getJson = vi.fn(async () => {
      throw new HttpError('Service Unavailable', 503, 'x')
    })

    await expect(
      collect(adapter.fetch(query(['greenhouse:vtex']), { http: { getJson }, report: () => {} })),
    ).rejects.toThrow('Service Unavailable')
  })

  /** Collects until the source fails, keeping what came before. */
  async function collectUntilError(iterable: AsyncIterable<RawPosting>) {
    const items: RawPosting[] = []
    try {
      for await (const item of iterable) items.push(item)
      return { items, error: null }
    } catch (error) {
      return { items, error: error as Error }
    }
  }

  it('fetches the companies after one that fails, then reports the failure', async () => {
    const getJson = vi.fn(async (url: string | URL) => {
      if (String(url).includes('vtex')) throw new HttpError('HTTP 500', 500, String(url))
      // An answer the provider can't read is that company's problem too.
      if (String(url).includes('ashby')) return { jobs: [null] }
      return String(url).includes('lever') ? leverFixture : greenhouseFixture
    })

    const { items, error } = await collectUntilError(
      adapter.fetch(
        query(['greenhouse:anthropic', 'greenhouse:vtex', 'ashby:openai', 'lever:palantir']),
        { http: { getJson }, report: () => {} },
      ),
    )

    expect(getJson).toHaveBeenCalledTimes(4)
    expect(items).toHaveLength(greenhouseFixture.jobs.length + leverFixture.length)
    expect(error?.message).toMatch(/^2 of 4 companies failed: VTEX: HTTP 500 \| OpenAI: /)
  })

  it('stops trying a platform that does not answer, but not the others', async () => {
    const down: BoardInfo[] = Array.from({ length: 5 }, (_, index) => ({
      id: `greenhouse:c${index}`,
      provider: 'greenhouse',
      slug: `c${index}`,
      name: `C${index}`,
      countryCode: null,
    }))
    const lever = known.filter((board) => board.provider === 'lever')
    const withDown = createCompanyBoardsAdapter({
      directory: { describe: async () => [...down, ...lever] },
      pauseMs: 0,
    })
    const getJson = vi.fn(async (url: string | URL) => {
      if (String(url).includes('greenhouse')) {
        throw new HttpError('Request failed: timeout', null, String(url))
      }
      return leverFixture
    })

    const { items, error } = await collectUntilError(
      withDown.fetch(query(['lever:palantir']), { http: { getJson }, report: () => {} }),
    )

    expect(getJson).toHaveBeenCalledTimes(3 + 1)
    expect(items).toHaveLength(leverFixture.length)
    expect(error?.message).toContain('5 of 6 companies failed')
  })

  it('only lists open jobs, so the posting-age retention rule does not apply', () => {
    expect(adapter.alwaysCurrent).toBe(true)
  })
})

describe('company boards adapter: normalize (real payloads, 2026-11-29)', () => {
  it('Greenhouse: unescapes the HTML description and finds the country in the location', () => {
    const job = normalize('greenhouse:anthropic', greenhouseFixture.jobs[0], 'Anthropic')
    expect(job).toMatchObject({
      title: 'Forward Deployed Engineer',
      companyName: 'Anthropic',
      locationText: 'Munich, Germany',
      countryCode: 'DE',
      sourceUrl: greenhouseFixture.jobs[0]?.absolute_url,
      applyUrl: greenhouseFixture.jobs[0]?.absolute_url,
    })
    expect(job.description).not.toMatch(/&lt;|<\/?[a-z]/i)
    expect(job.description.length).toBeGreaterThan(100)
  })

  it('Greenhouse: a Brazilian company job without a country ("Remoto") is remote in Brazil', () => {
    expect(normalize('greenhouse:stone', greenhouseFixture.jobs[1], 'Stone', 'BR')).toMatchObject({
      companyName: 'Stone',
      locationText: 'Remoto',
      countryCode: 'BR',
      workMode: 'remote',
      seniority: 'manager',
    })
  })

  it('Ashby: salary, work mode, contract and country from the structured fields', () => {
    expect(normalize('ashby:openai', ashbyFixture.jobs[0], 'OpenAI')).toMatchObject({
      companyName: 'OpenAI',
      countryCode: 'US',
      employmentType: 'full_time',
      salary: { currency: 'USD', period: 'year' },
    })
    expect(normalize('ashby:cognition', ashbyFixture.jobs[1], 'Cognition')).toMatchObject({
      title: 'Forward Deployed Engineer - LATAM',
      countryCode: 'BR',
      workMode: 'onsite',
    })
  })

  it('Lever: ISO country, work mode and the job page as the source link', () => {
    expect(normalize('lever:palantir', leverFixture[0], 'Palantir')).toMatchObject({
      title: 'Forward Deployed AI Engineer',
      companyName: 'Palantir',
      countryCode: 'US',
      workMode: 'hybrid',
      employmentType: 'full_time',
      sourceUrl: leverFixture[0]?.hostedUrl,
      applyUrl: leverFixture[0]?.applyUrl,
    })
  })

  it('names a board without a known name after its slug', () => {
    expect(normalize('lever:palantir', leverFixture[0]).companyName).toBe('Palantir')
    expect(titleize('scale-ai')).toBe('Scale Ai')
  })

  it('rejects a payload from an unknown board', () => {
    expect(() =>
      adapter.normalize({ externalId: 'x', payload: { board: 'workday:acme', job: {} } }),
    ).toThrow('Unknown company board')
  })
})
