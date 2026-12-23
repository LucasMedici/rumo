import { searchCriteriaSchema } from '@rumo/contracts'
import { describe, expect, it, vi } from 'vitest'
import type { Prisma } from '../../infra/prisma.js'
import { ConflictError } from '../../shared/errors.js'
import { createCompanyBoardsAdapter } from '../job-sources/adapters/company-boards/company-boards.adapter.js'
import { createGithubIssuesAdapter } from '../job-sources/adapters/github-issues/github-issues.adapter.js'
import { remotiveAdapter } from '../job-sources/adapters/remotive/remotive.adapter.js'
import { createSourceRegistry } from '../job-sources/core/registry.js'
import type { RunnableSearch } from '../searches/searches.service.js'
import { SearchRunsService } from './search-runs.service.js'

const USER_ID = '7b0c5a1e-3f2d-4c8b-9a6e-1d2f3a4b5c6d'
const NOW = new Date('2026-11-29T12:00:00Z')
const HOUR = 60 * 60 * 1000

const nodeSearch: RunnableSearch = {
  id: '019abc12-0000-7000-8000-00000000a5e1',
  name: 'Node',
  criteria: searchCriteriaSchema.parse({ includeTerms: ['node'] }),
  sources: [
    { key: 'github-issues', options: { repos: ['backend-br/vagas'] } },
    { key: 'remotive', options: {} },
  ],
}

type RunData = { sourceKey: string; status?: string; nextRunAt?: Date }

function setup({
  lastRuns = {} as Record<string, Date>,
  searches = [nodeSearch],
  activeBoards = [] as string[],
} = {}) {
  const calls: string[] = []
  let counter = 0
  const prisma = {
    ingestionRun: {
      findFirst: vi.fn(async ({ where }: { where: { sourceKey: string } }) => {
        const startedAt = lastRuns[where.sourceKey]
        return startedAt ? { startedAt } : null
      }),
    },
    searchBatch: {
      create: vi.fn(
        async ({
          data,
        }: {
          data: { searchIds: string[]; finishedAt: Date | null; runs: { create: RunData[] } }
        }) => ({
          id: '019abc12-0000-7000-8000-00000000ba7c',
          userId: USER_ID,
          searchIds: data.searchIds,
          startedAt: NOW,
          finishedAt: data.finishedAt,
          runs: data.runs.create.map((run) => ({
            id: `019abc12-0000-7000-8000-00000000000${++counter}`,
            sourceKey: run.sourceKey,
            status: run.status ?? 'running',
            stage: null,
            processed: 0,
            nextRunAt: run.nextRunAt ?? null,
            startedAt: NOW,
            finishedAt: run.status === 'skipped' ? NOW : null,
            stats: {},
            error: null,
            source: { name: run.sourceKey === 'remotive' ? 'Remotive' : 'GitHub' },
          })),
        }),
      ),
      findFirst: vi.fn(async () => null),
    },
  }
  Object.assign(prisma.ingestionRun, { update: vi.fn(async (_args: unknown) => ({})) })
  const searchesService = {
    findRunnable: vi.fn(async () => searches),
    markRun: vi.fn(async () => {}),
  }
  const runner = {
    executeBatch: vi.fn(async () => {
      calls.push('execute')
    }),
    failBatch: vi.fn(async (_batchId: string, _error: unknown) => {}),
  }
  const profile = { blockedCompanies: vi.fn(async () => [] as string[]) }
  const companyBoards = {
    activeBoardIds: vi.fn(async () => activeBoards),
    discoverIfDue: vi.fn(async (_userId: string, report: (stage: string) => void) => {
      report('Procurando empresas novas no Hacker News')
      return 0
    }),
  }
  const retention = {
    purgeQuietly: vi.fn(async () => {
      calls.push('purge')
    }),
  }
  const service = new SearchRunsService({
    prisma: prisma as unknown as Prisma,
    // Registry order = run order: Remotive first, then GitHub.
    registry: createSourceRegistry([
      remotiveAdapter,
      createGithubIssuesAdapter(),
      createCompanyBoardsAdapter({ directory: { describe: async () => [] } }),
    ]),
    searches: searchesService,
    runner,
    retention,
    companyBoards,
    profile,
    now: () => NOW,
    logger: { error: vi.fn() },
  })
  return { service, prisma, searchesService, runner, calls, profile, companyBoards }
}

describe('SearchRunsService.start', () => {
  it('finds new companies first, then turns "all active companies" into the active boards', async () => {
    const withAll: RunnableSearch = {
      ...nodeSearch,
      sources: [{ key: 'company-boards', options: { mode: 'all', boards: [] } }],
    }
    const ctx = setup({ searches: [withAll], activeBoards: ['ashby:openai', 'greenhouse:stone'] })

    await ctx.service.start(USER_ID, {})
    await vi.waitFor(() => expect(ctx.runner.executeBatch).toHaveBeenCalled())

    expect(ctx.runner.executeBatch).toHaveBeenCalledWith(
      expect.objectContaining({
        searches: [
          expect.objectContaining({
            sources: [
              {
                key: 'company-boards',
                options: { mode: 'selected', boards: ['ashby:openai', 'greenhouse:stone'] },
              },
            ],
          }),
        ],
      }),
    )
    // The discovery progress shows on the company career sites source, then it goes back in line.
    const stages = (
      ctx.prisma.ingestionRun as unknown as { update: ReturnType<typeof vi.fn> }
    ).update.mock.calls.map(([args]) => (args as { data: { stage: string | null } }).data.stage)
    expect(stages).toEqual(['Procurando empresas novas no Hacker News', null])
  })

  it('creates a batch with one run per source (registry order) and runs it in the background', async () => {
    const ctx = setup()

    const batch = await ctx.service.start(USER_ID, {})

    expect(batch).toMatchObject({ status: 'running', searchIds: [nodeSearch.id] })
    expect(batch.runs.map((run) => [run.sourceKey, run.status])).toEqual([
      ['remotive', 'running'],
      ['github-issues', 'running'],
    ])
    expect(ctx.searchesService.markRun).toHaveBeenCalledWith([nodeSearch.id], NOW)
    await vi.waitFor(() => expect(ctx.runner.executeBatch).toHaveBeenCalled())
    expect(ctx.calls).toEqual(['purge', 'execute']) // retention first: the DB grows only here
    expect(ctx.runner.executeBatch).toHaveBeenCalledWith(
      expect.objectContaining({
        searches: [nodeSearch],
        runs: [
          expect.objectContaining({ sourceKey: 'remotive' }),
          expect.objectContaining({ sourceKey: 'github-issues' }),
        ],
      }),
    )
  })

  it('skips a source fetched too recently (Remotive: ~4 a day), telling when it can run', async () => {
    const ctx = setup({ lastRuns: { remotive: new Date(NOW.getTime() - HOUR) } })

    const batch = await ctx.service.start(USER_ID, {})

    expect(batch.runs[0]).toMatchObject({
      sourceKey: 'remotive',
      status: 'skipped',
      nextRunAt: new Date(NOW.getTime() + 5 * HOUR).toISOString(),
    })
    await vi.waitFor(() => expect(ctx.runner.executeBatch).toHaveBeenCalled())
    expect(ctx.runner.executeBatch).toHaveBeenCalledWith(
      expect.objectContaining({ runs: [expect.objectContaining({ sourceKey: 'github-issues' })] }),
    )
  })

  it('finishes right away, without running anything, when every source must wait', async () => {
    const recent = new Date(NOW.getTime() - 10 * 60 * 1000)
    const ctx = setup({ lastRuns: { remotive: recent, 'github-issues': recent } })

    const batch = await ctx.service.start(USER_ID, {})

    expect(batch.status).toBe('finished')
    expect(ctx.runner.executeBatch).not.toHaveBeenCalled()
  })

  it('refuses when there is nothing to run', async () => {
    const ctx = setup({ searches: [] })

    await expect(ctx.service.start(USER_ID, {})).rejects.toBeInstanceOf(ConflictError)
    expect(ctx.prisma.searchBatch.create).not.toHaveBeenCalled()
  })

  it('refuses a second batch while one is running (unique index)', async () => {
    const ctx = setup()
    ctx.prisma.searchBatch.create.mockRejectedValueOnce(
      Object.assign(new Error('Unique constraint failed'), { code: 'P2002' }),
    )

    await expect(ctx.service.start(USER_ID, {})).rejects.toBeInstanceOf(ConflictError)
    expect(ctx.runner.executeBatch).not.toHaveBeenCalled()
  })

  it('closes the batch when the blocked companies cannot be read', async () => {
    const ctx = setup()
    const failure = new Error('database down')
    ctx.profile.blockedCompanies.mockRejectedValueOnce(failure)

    const batch = await ctx.service.start(USER_ID, {})
    await vi.waitFor(() => expect(ctx.runner.failBatch).toHaveBeenCalledWith(batch.id, failure))

    expect(ctx.runner.executeBatch).not.toHaveBeenCalled()
  })

  it('closes the batch when the active companies cannot be read', async () => {
    const withAll: RunnableSearch = {
      ...nodeSearch,
      sources: [{ key: 'company-boards', options: { mode: 'all', boards: [] } }],
    }
    const ctx = setup({ searches: [withAll] })
    const failure = new Error('database down')
    ctx.companyBoards.activeBoardIds.mockRejectedValueOnce(failure)

    const batch = await ctx.service.start(USER_ID, {})
    await vi.waitFor(() => expect(ctx.runner.failBatch).toHaveBeenCalledWith(batch.id, failure))
  })

  it('still runs the batch when the "last run" date cannot be saved', async () => {
    const ctx = setup()
    ctx.searchesService.markRun.mockRejectedValueOnce(new Error('database down'))

    await expect(ctx.service.start(USER_ID, {})).resolves.toMatchObject({ status: 'running' })
    await vi.waitFor(() => expect(ctx.runner.executeBatch).toHaveBeenCalled())
  })

  it('returns null when the user never searched', async () => {
    expect(await setup().service.latest(USER_ID)).toBeNull()
  })
})
