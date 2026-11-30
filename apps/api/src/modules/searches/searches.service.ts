import {
  type createSearchSchema,
  type Search,
  type SearchCriteria,
  type SearchSource,
  searchCriteriaSchema,
  searchSourceSchema,
  type updateSearchSchema,
} from '@rumo/contracts'
import { z } from 'zod'
import type { Prisma as PrismaTypes } from '../../generated/prisma/client.js'
import type { Prisma } from '../../infra/prisma.js'
import { ConflictError, NotFoundError, ValidationError } from '../../shared/errors.js'
import type { SourceRegistry } from '../job-sources/core/registry.js'

type CreateSearch = z.output<typeof createSearchSchema>
type UpdateSearch = z.output<typeof updateSearchSchema>

const searchInclude = {
  _count: { select: { jobs: true } },
} satisfies PrismaTypes.SearchInclude

type SearchRow = PrismaTypes.SearchGetPayload<{ include: typeof searchInclude }>

/** A search ready to run: its criteria and sources, parsed. */
export type RunnableSearch = {
  id: string
  name: string
  criteria: SearchCriteria
  sources: SearchSource[]
}

const storedSources = z.array(searchSourceSchema)

/** Saved searches of a user. Everything is scoped by `userId` (others' searches → 404). */
export class SearchesService {
  constructor(private readonly deps: { prisma: Prisma; registry: SourceRegistry }) {}

  async list(userId: string): Promise<Search[]> {
    const rows = await this.deps.prisma.search.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      include: searchInclude,
    })
    return rows.map(toSearch)
  }

  async get(userId: string, searchId: string): Promise<Search> {
    return toSearch(await this.findOwned(userId, searchId))
  }

  async create(userId: string, input: CreateSearch): Promise<Search> {
    const row = await this.deps.prisma.search.create({
      data: {
        userId,
        name: input.name,
        enabled: input.enabled,
        criteria: input.criteria,
        sources: this.validateSources(input.sources),
      },
      include: searchInclude,
    })
    return toSearch(row)
  }

  async update(userId: string, searchId: string, input: UpdateSearch): Promise<Search> {
    await this.findOwned(userId, searchId)
    const row = await this.deps.prisma.search.update({
      where: { id: searchId },
      data: {
        name: input.name,
        enabled: input.enabled,
        criteria: input.criteria,
        sources: input.sources && this.validateSources(input.sources),
      },
      include: searchInclude,
    })
    return toSearch(row)
  }

  /** Deletes the search; the jobs it found stay (they may be in the user's list). */
  async remove(userId: string, searchId: string): Promise<void> {
    await this.findOwned(userId, searchId)
    await this.deps.prisma.search.delete({ where: { id: searchId } })
  }

  /**
   * Searches to run: the given ones (must exist and be enabled) or, without ids, every enabled
   * search of the user. Sources no longer available are left out.
   */
  async findRunnable(userId: string, searchIds?: string[]): Promise<RunnableSearch[]> {
    const rows = await this.deps.prisma.search.findMany({
      where: { userId, ...(searchIds ? { id: { in: searchIds } } : { enabled: true }) },
      orderBy: { createdAt: 'asc' },
    })
    if (searchIds) {
      if (rows.length !== new Set(searchIds).size) throw new NotFoundError('Search')
      if (rows.some((row) => !row.enabled)) {
        throw new ConflictError('This search is paused. Enable it to run.')
      }
    }
    const available = new Set(this.deps.registry.keys())
    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      criteria: searchCriteriaSchema.parse(row.criteria),
      sources: storedSources.parse(row.sources).filter((source) => available.has(source.key)),
    }))
  }

  async markRun(searchIds: string[], at: Date): Promise<void> {
    await this.deps.prisma.search.updateMany({
      where: { id: { in: searchIds } },
      data: { lastRunAt: at },
    })
  }

  private async findOwned(userId: string, searchId: string): Promise<SearchRow> {
    const row = await this.deps.prisma.search.findFirst({
      where: { id: searchId, userId },
      include: searchInclude,
    })
    if (!row) throw new NotFoundError('Search')
    return row
  }

  /** Each source is the authority on its own options (and must be available). */
  private validateSources(sources: SearchSource[]): SearchSource[] {
    const available = new Set(this.deps.registry.keys())
    return sources.map((source, index) => {
      if (!available.has(source.key)) {
        throw new ValidationError('Source not available', [
          { path: `/sources/${index}/key`, message: `Unknown source: ${source.key}` },
        ])
      }
      const result = this.deps.registry.get(source.key).optionsSchema.safeParse(source.options)
      if (!result.success) {
        throw new ValidationError(
          'Invalid source options',
          result.error.issues.map((issue) => ({
            path: `/sources/${index}/options/${issue.path.join('/')}`,
            message: issue.message,
          })),
        )
      }
      return { ...source, options: result.data } as SearchSource
    })
  }
}

function toSearch(row: SearchRow): Search {
  return {
    id: row.id,
    name: row.name,
    enabled: row.enabled,
    criteria: searchCriteriaSchema.parse(row.criteria),
    sources: storedSources.parse(row.sources),
    lastRunAt: row.lastRunAt?.toISOString() ?? null,
    jobCount: row._count.jobs,
    createdAt: row.createdAt.toISOString(),
  }
}
