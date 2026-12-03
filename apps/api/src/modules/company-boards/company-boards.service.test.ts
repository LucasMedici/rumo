import { searchCriteriaSchema } from '@rumo/contracts'
import { describe, expect, it, vi } from 'vitest'
import { type HttpClient, HttpError } from '../../infra/http/http-client.js'
import type { Prisma } from '../../infra/prisma.js'
import type { RunnableSearch } from '../searches/searches.service.js'
import { CompanyBoardsService } from './company-boards.service.js'

const USER_ID = '7b0c5a1e-3f2d-4c8b-9a6e-1d2f3a4b5c6d'
const BOARD_ID = '019abc12-0000-7000-8000-00000000b0a1'

/** A Greenhouse board with two jobs: one fits a "backend" search, the other doesn't. */
const greenhouseJobs = {
  jobs: [
    {
      id: 1,
      title: 'Backend Engineer',
      absolute_url: 'https://job-boards.greenhouse.io/acme/jobs/1',
      location: { name: 'Remote' },
    },
    {
      id: 2,
      title: 'Product Designer',
      absolute_url: 'https://job-boards.greenhouse.io/acme/jobs/2',
      location: { name: 'Remote' },
    },
  ],
}

function setup({
  responses = {} as Record<string, unknown>,
  searches = [] as RunnableSearch[],
} = {}) {
  const getJson = vi.fn(async (url: string | URL) => {
    const key = String(url)
    if (!(key in responses)) throw new HttpError('Not Found', 404, key)
    return responses[key]
  })
  const boardRow = (data: Record<string, unknown>) => ({
    userId: USER_ID,
    boardId: BOARD_ID,
    status: 'active',
    matchingJobs: 1,
    board: {
      id: BOARD_ID,
      provider: 'greenhouse',
      slug: 'acme',
      name: 'Acme',
      countryCode: null,
      origin: 'user',
      openJobs: 2,
      lastCheckedAt: new Date('2026-12-03T12:00:00Z'),
    },
    ...data,
  })
  const prisma = {
    companyBoard: {
      findMany: vi.fn(async (_args: unknown) => [] as { id: string }[]),
      upsert: vi.fn(async (_args: unknown) => ({ id: BOARD_ID })),
    },
    userCompanyBoard: {
      findMany: vi.fn(async (_args: unknown) => [] as unknown[]),
      createMany: vi.fn(async (_args: unknown) => ({ count: 0 })),
      upsert: vi.fn(async ({ create }: { create: Record<string, unknown> }) => boardRow(create)),
      updateMany: vi.fn(async (_args: unknown) => ({ count: 1 })),
      findUniqueOrThrow: vi.fn(async () => boardRow({ status: 'ignored' })),
    },
  }
  const service = new CompanyBoardsService({
    prisma: prisma as unknown as Prisma,
    http: { getJson } satisfies HttpClient,
    searches: { findRunnable: vi.fn(async () => searches) },
    pauseMs: 0,
    logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
  })
  return { service, prisma, getJson }
}

const backendSearch: RunnableSearch = {
  id: 's1',
  name: 'Backend',
  criteria: searchCriteriaSchema.parse({ includeTerms: ['backend'] }),
  sources: [],
}

const hnResponses = {
  'https://hn.algolia.com/api/v1/search_by_date?tags=story,author_whoishiring&hitsPerPage=20': {
    hits: [
      { objectID: '100', title: 'Ask HN: Who is hiring? (December 2026)' },
      { objectID: '99', title: 'Ask HN: Who wants to be hired? (December 2026)' },
    ],
  },
  'https://hn.algolia.com/api/v1/items/100': {
    children: [
      { text: 'Acme | Backend | Remote | https:&#x2F;&#x2F;job-boards.greenhouse.io&#x2F;acme' },
      { text: 'Design Co | Designer | https:&#x2F;&#x2F;job-boards.greenhouse.io&#x2F;designco' },
      { text: 'Gone | Role | https:&#x2F;&#x2F;jobs.lever.co&#x2F;gone' },
    ],
  },
  'https://boards-api.greenhouse.io/v1/boards/acme/jobs': greenhouseJobs,
  'https://boards-api.greenhouse.io/v1/boards/designco/jobs': {
    jobs: [greenhouseJobs.jobs[1]], // only a designer job: fits no search
  },
}

describe('CompanyBoardsService.discoverIfDue', () => {
  it('activates the companies of "Who is hiring" whose jobs fit the searches', async () => {
    const { service, prisma } = setup({ responses: hnResponses, searches: [backendSearch] })
    const report = vi.fn()

    const added = await service.discoverIfDue(USER_ID, report)

    expect(added).toBe(1)
    expect(prisma.companyBoard.upsert).toHaveBeenCalledOnce()
    expect(prisma.companyBoard.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        create: expect.objectContaining({
          provider: 'greenhouse',
          slug: 'acme',
          name: 'Acme',
          origin: 'hacker_news',
          openJobs: 2,
        }),
      }),
    )
    expect(prisma.userCompanyBoard.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        create: { userId: USER_ID, boardId: BOARD_ID, status: 'active', matchingJobs: 1 },
      }),
    )
    expect(report).toHaveBeenCalledWith('Procurando empresas novas no Hacker News')
    expect(report).toHaveBeenCalledWith(
      'Conferindo empresas do Hacker News (3 de 3) · 1 com vagas para você',
    )
  })

  it('leaves alone the companies the user already has (any status)', async () => {
    const { service, prisma } = setup({ responses: hnResponses, searches: [backendSearch] })
    prisma.userCompanyBoard.findMany.mockResolvedValueOnce([
      { board: { provider: 'greenhouse', slug: 'acme' } },
    ])

    expect(await service.discoverIfDue(USER_ID, vi.fn())).toBe(0)
    expect(prisma.companyBoard.upsert).not.toHaveBeenCalled()
  })

  it('runs at most once a week per user', async () => {
    const { service, getJson } = setup({ responses: hnResponses, searches: [backendSearch] })

    await service.discoverIfDue(USER_ID, vi.fn())
    const calls = getJson.mock.calls.length
    expect(await service.discoverIfDue(USER_ID, vi.fn())).toBe(0)
    expect(getJson).toHaveBeenCalledTimes(calls)
  })

  it('never throws: Hacker News down only skips the discovery', async () => {
    const { service } = setup({ responses: {} })
    await expect(service.discoverIfDue(USER_ID, vi.fn())).resolves.toBe(0)
  })
})

describe('CompanyBoardsService.activeBoardIds', () => {
  it('activates the catalog companies for a new user and lists the active boards', async () => {
    const { service, prisma } = setup()
    prisma.companyBoard.findMany.mockResolvedValueOnce([{ id: 'c1' }, { id: 'c2' }])
    prisma.userCompanyBoard.findMany.mockResolvedValueOnce([
      { board: { provider: 'ashby', slug: 'openai' } },
      { board: { provider: 'greenhouse', slug: 'stone' } },
    ])

    expect(await service.activeBoardIds(USER_ID)).toEqual(['ashby:openai', 'greenhouse:stone'])
    expect(prisma.userCompanyBoard.createMany).toHaveBeenCalledWith({
      data: [
        { userId: USER_ID, boardId: 'c1', status: 'active' },
        { userId: USER_ID, boardId: 'c2', status: 'active' },
      ],
      skipDuplicates: true,
    })
  })
})
