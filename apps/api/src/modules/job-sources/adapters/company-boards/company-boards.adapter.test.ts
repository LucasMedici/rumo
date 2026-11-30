import type { CompanyBoardsOptions } from '@rumo/contracts'
import { describe, expect, it, vi } from 'vitest'
import { type HttpClient, HttpError } from '../../../../infra/http/http-client.js'
import { sourceJobSchema } from '../../../jobs/domain/source-job.js'
import type { FetchQuery, RawPosting } from '../../core/adapter.js'
import ashbyFixture from './__fixtures__/ashby-job-board.json' with { type: 'json' }
import greenhouseFixture from './__fixtures__/greenhouse-jobs.json' with { type: 'json' }
import leverFixture from './__fixtures__/lever-postings.json' with { type: 'json' }
import { createCompanyBoardsAdapter } from './company-boards.adapter.js'

const adapter = createCompanyBoardsAdapter({ pauseMs: 0 })

async function collect(iterable: AsyncIterable<RawPosting>) {
  const items: RawPosting[] = []
  for await (const item of iterable) items.push(item)
  return items
}

const query = (...boards: CompanyBoardsOptions['boards'][]): FetchQuery<CompanyBoardsOptions> => ({
  terms: ['engineer'],
  options: boards.map((list) => ({ boards: list })),
  postedAfter: new Date('2026-11-01'),
})

const normalize = (board: string, job: unknown) =>
  sourceJobSchema.parse(adapter.normalize({ externalId: 'x', payload: { board, job } }))

describe('company boards adapter: fetch', () => {
  it('fetches the union of the boards of every search, once each, from the public endpoints', async () => {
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

    expect(getJson.mock.calls.map(([url]) => String(url))).toEqual([
      'https://api.ashbyhq.com/posting-api/job-board/openai?includeCompensation=true',
      'https://boards-api.greenhouse.io/v1/boards/anthropic/jobs?content=true',
      'https://api.lever.co/v0/postings/palantir?mode=json',
    ])
    expect(report.mock.calls.map(([stage]) => stage)).toEqual([
      'OpenAI (1 de 3)',
      'Anthropic (2 de 3)',
      'Palantir (3 de 3)',
    ])
    expect(postings).toHaveLength(
      ashbyFixture.jobs.length + greenhouseFixture.jobs.length + leverFixture.length,
    )
    expect(postings[0]?.externalId).toBe(`ashby:openai:${ashbyFixture.jobs[0]?.id}`)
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

  it('only lists open jobs, so the posting-age retention rule does not apply', () => {
    expect(adapter.alwaysCurrent).toBe(true)
  })
})

describe('company boards adapter: normalize (real payloads, 2026-11-29)', () => {
  it('Greenhouse: unescapes the HTML description and finds the country in the location', () => {
    const job = normalize('greenhouse:anthropic', greenhouseFixture.jobs[0])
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
    expect(normalize('greenhouse:stone', greenhouseFixture.jobs[1])).toMatchObject({
      companyName: 'Stone',
      locationText: 'Remoto',
      countryCode: 'BR',
      workMode: 'remote',
      seniority: 'manager',
    })
  })

  it('Ashby: salary, work mode, contract and country from the structured fields', () => {
    expect(normalize('ashby:openai', ashbyFixture.jobs[0])).toMatchObject({
      companyName: 'OpenAI',
      countryCode: 'US',
      employmentType: 'full_time',
      salary: { currency: 'USD', period: 'year' },
    })
    expect(normalize('ashby:cognition', ashbyFixture.jobs[1])).toMatchObject({
      title: 'Forward Deployed Engineer - LATAM',
      countryCode: 'BR',
      workMode: 'onsite',
    })
  })

  it('Lever: ISO country, work mode and the job page as the source link', () => {
    expect(normalize('lever:palantir', leverFixture[0])).toMatchObject({
      title: 'Forward Deployed AI Engineer',
      companyName: 'Palantir',
      countryCode: 'US',
      workMode: 'hybrid',
      employmentType: 'full_time',
      sourceUrl: leverFixture[0]?.hostedUrl,
      applyUrl: leverFixture[0]?.applyUrl,
    })
  })

  it('rejects a payload from an unknown board', () => {
    expect(() =>
      adapter.normalize({ externalId: 'x', payload: { board: 'workday:acme', job: {} } }),
    ).toThrow('Unknown company board')
  })
})
