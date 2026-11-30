import { createSearchSchema, type SearchCriteria } from '@rumo/contracts'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Prisma } from '../../infra/prisma.js'
import { ConflictError, NotFoundError, ValidationError } from '../../shared/errors.js'
import { createGithubIssuesAdapter } from '../job-sources/adapters/github-issues/github-issues.adapter.js'
import { remotiveAdapter } from '../job-sources/adapters/remotive/remotive.adapter.js'
import { createSourceRegistry } from '../job-sources/core/registry.js'
import { SearchesService } from './searches.service.js'

const USER_ID = '7b0c5a1e-3f2d-4c8b-9a6e-1d2f3a4b5c6d'
const SEARCH_ID = '019abc12-0000-7000-8000-00000000a5e1'
const NOW = new Date('2026-11-29T12:00:00Z')

const criteria: SearchCriteria = {
  includeTerms: ['node'],
  excludeTerms: [],
  seniorities: [],
  locations: ['brazil'],
  workModes: [],
}

function row(overrides: Record<string, unknown> = {}) {
  return {
    id: SEARCH_ID,
    userId: USER_ID,
    name: 'Node BR',
    criteria,
    sources: [{ key: 'github-issues', options: { repos: ['backend-br/vagas'] } }],
    enabled: true,
    lastRunAt: null,
    createdAt: NOW,
    updatedAt: NOW,
    _count: { jobs: 3 },
    ...overrides,
  }
}

function setup() {
  const prisma = {
    search: {
      findMany: vi.fn(async (_args: unknown) => [row()]),
      findFirst: vi.fn(async (_args: unknown) => row() as ReturnType<typeof row> | null),
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => row(data)),
      update: vi.fn(async ({ data }: { data: Record<string, unknown> }) => row(data)),
      updateMany: vi.fn(async (_args: unknown) => ({ count: 1 })),
      delete: vi.fn(async (_args: unknown) => ({})),
    },
    searchJob: {
      findMany: vi.fn(async (_args: unknown) => [
        { jobId: 'mid' },
        { jobId: 'senior' },
        { jobId: 'gone' },
      ]),
      deleteMany: vi.fn(async (_args: unknown) => ({ count: 0 })),
    },
  }
  const matchable = (id: string, overrides: object = {}) => ({
    id,
    title: 'Backend Node.js Developer',
    seniority: null,
    workMode: 'remote' as const,
    countryCode: null,
    locationText: null,
    sourceKeys: ['github-issues'],
    ...overrides,
  })
  const jobs = {
    findForMatching: vi.fn(async (_ids: string[]) => [
      matchable('mid', { seniority: 'mid' }),
      matchable('senior', { seniority: 'senior' }),
      matchable('gone', { sourceKeys: ['remotive'] }),
    ]),
  }
  const service = new SearchesService({
    prisma: prisma as unknown as Prisma,
    registry: createSourceRegistry([remotiveAdapter, createGithubIssuesAdapter()]),
    jobs,
  })
  return { service, prisma, jobs }
}

let ctx: ReturnType<typeof setup>
beforeEach(() => {
  ctx = setup()
})

describe('SearchesService', () => {
  it('creates a search with the source options defaulted by the source', async () => {
    const input = createSearchSchema.parse({
      name: 'Node BR',
      criteria: { includeTerms: ['node'] },
      sources: [{ key: 'github-issues' }, { key: 'remotive' }],
    })

    const search = await ctx.service.create(USER_ID, input)

    const data = ctx.prisma.search.create.mock.calls[0]?.[0].data
    expect(data).toMatchObject({ userId: USER_ID, name: 'Node BR' })
    expect(data?.sources).toEqual([
      {
        key: 'github-issues',
        options: {
          repos: [
            'backend-br/vagas',
            'frontendbr/vagas',
            'CocoaHeadsBrasil/vagas',
            'dotnetdevbr/vagas',
          ],
        },
      },
      { key: 'remotive', options: {} },
    ])
    expect(search).toMatchObject({ id: SEARCH_ID, jobCount: 3, lastRunAt: null })
  })

  it('rejects a source that is not available', async () => {
    const registry = createSourceRegistry([remotiveAdapter]) // no GitHub
    const service = new SearchesService({
      prisma: ctx.prisma as unknown as Prisma,
      registry,
      jobs: ctx.jobs,
    })
    const input = createSearchSchema.parse({
      name: 'Node BR',
      criteria: {},
      sources: [{ key: 'github-issues' }],
    })

    await expect(service.create(USER_ID, input)).rejects.toBeInstanceOf(ValidationError)
  })

  it('scopes every access by user (other users get 404)', async () => {
    ctx.prisma.search.findFirst.mockResolvedValue(null)

    await expect(ctx.service.get(USER_ID, SEARCH_ID)).rejects.toBeInstanceOf(NotFoundError)
    await expect(ctx.service.remove(USER_ID, SEARCH_ID)).rejects.toBeInstanceOf(NotFoundError)
    expect(ctx.prisma.search.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: SEARCH_ID, userId: USER_ID } }),
    )
    expect(ctx.prisma.search.delete).not.toHaveBeenCalled()
  })

  describe('update: the jobs already found are checked against the new criteria', () => {
    it('unlinks jobs that no longer fit (seniority) or whose source left the search', async () => {
      ctx.prisma.search.update.mockResolvedValueOnce(
        row({ criteria: { ...criteria, seniorities: ['mid'], locations: ['brazil'] } }),
      )

      await ctx.service.update(USER_ID, SEARCH_ID, {
        criteria: { ...criteria, seniorities: ['mid'] },
      })

      // "mid" stays (Brazilian community board: no country = Brazil); "senior" and "gone" leave.
      expect(ctx.prisma.searchJob.deleteMany).toHaveBeenCalledWith({
        where: { searchId: SEARCH_ID, jobId: { in: ['senior', 'gone'] } },
      })
    })

    it('does not touch the links when only the name or the status changes', async () => {
      await ctx.service.update(USER_ID, SEARCH_ID, { name: 'Outro nome', enabled: false })

      expect(ctx.jobs.findForMatching).not.toHaveBeenCalled()
      expect(ctx.prisma.searchJob.deleteMany).not.toHaveBeenCalled()
    })
  })

  describe('findRunnable', () => {
    it('without ids: every enabled search of the user, parsed', async () => {
      const searches = await ctx.service.findRunnable(USER_ID)

      expect(ctx.prisma.search.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { userId: USER_ID, enabled: true } }),
      )
      expect(searches).toEqual([
        {
          id: SEARCH_ID,
          name: 'Node BR',
          criteria,
          sources: [{ key: 'github-issues', options: { repos: ['backend-br/vagas'] } }],
        },
      ])
    })

    it('with ids: 404 for searches that are not the user’s, 409 for paused ones', async () => {
      ctx.prisma.search.findMany.mockResolvedValueOnce([])
      await expect(ctx.service.findRunnable(USER_ID, [SEARCH_ID])).rejects.toBeInstanceOf(
        NotFoundError,
      )

      ctx.prisma.search.findMany.mockResolvedValueOnce([row({ enabled: false })])
      await expect(ctx.service.findRunnable(USER_ID, [SEARCH_ID])).rejects.toBeInstanceOf(
        ConflictError,
      )
    })

    it('leaves out sources that are no longer available', async () => {
      const service = new SearchesService({
        prisma: ctx.prisma as unknown as Prisma,
        registry: createSourceRegistry([remotiveAdapter]),
        jobs: ctx.jobs,
      })
      ctx.prisma.search.findMany.mockResolvedValueOnce([
        row({ sources: [{ key: 'github-issues', options: {} }, { key: 'remotive' }] }),
      ])

      const [search] = await service.findRunnable(USER_ID)

      expect(search?.sources).toEqual([{ key: 'remotive', options: {} }])
    })
  })
})
