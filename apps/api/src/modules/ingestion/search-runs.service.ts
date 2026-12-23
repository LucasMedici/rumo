import {
  type IngestionRun,
  ingestionStatsSchema,
  type SearchBatch,
  type StartSearchBatchInput,
} from '@rumo/contracts'
import type { Prisma as PrismaTypes } from '../../generated/prisma/client.js'
import type { Prisma } from '../../infra/prisma.js'
import { ConflictError } from '../../shared/errors.js'
import type { CompanyBoardsService } from '../company-boards/company-boards.service.js'
import type { SourceRegistry } from '../job-sources/core/registry.js'
import { isUniqueViolation } from '../jobs/jobs.service.js'
import type { ProfileService } from '../profile/profile.service.js'
import type { RunnableSearch, SearchesService } from '../searches/searches.service.js'
import { type BatchToRun, emptyStats, type IngestionRunner } from './ingestion-runner.js'
import type { RetentionService } from './retention.service.js'

const batchInclude = {
  runs: { orderBy: { id: 'asc' }, include: { source: { select: { name: true } } } },
} satisfies PrismaTypes.SearchBatchInclude

type BatchRow = PrismaTypes.SearchBatchGetPayload<{ include: typeof batchInclude }>
type RunRow = BatchRow['runs'][number]

/**
 * "Buscar vagas": starts a batch that runs the user's searches in the background, fetching each
 * source once. Sources still within their minimum interval (e.g. Remotive: ~4 fetches a day) are
 * recorded as skipped, with the time they can run again.
 */
export class SearchRunsService {
  constructor(
    private readonly deps: {
      prisma: Prisma
      registry: SourceRegistry
      searches: Pick<SearchesService, 'findRunnable' | 'markRun'>
      runner: Pick<IngestionRunner, 'executeBatch' | 'failBatch'>
      /** Companies the user never wants to see: their postings are not stored. */
      profile?: Pick<ProfileService, 'blockedCompanies'>
      /** Finds new companies and resolves "all active companies" (company career sites). */
      companyBoards?: Pick<CompanyBoardsService, 'activeBoardIds' | 'discoverIfDue'>
      /** Cleans old data before each batch (the only moment the database grows). */
      retention?: Pick<RetentionService, 'purgeQuietly'>
      now?: () => Date
      logger?: Pick<Console, 'error'>
    },
  ) {}

  private now() {
    return this.deps.now?.() ?? new Date()
  }

  async start(userId: string, input: StartSearchBatchInput): Promise<SearchBatch> {
    const { prisma, registry } = this.deps
    const searches = await this.deps.searches.findRunnable(userId, input.searchIds)
    if (searches.length === 0) {
      throw new ConflictError('There are no enabled searches to run. Create or enable one first.')
    }
    // Registry order: a stable, predictable order in the progress panel.
    const sourceKeys = registry
      .keys()
      .filter((key) => searches.some((search) => search.sources.some((s) => s.key === key)))

    const now = this.now()
    const plans = await Promise.all(
      sourceKeys.map(async (key) => ({ key, nextRunAt: await this.nextRunAt(userId, key, now) })),
    )

    let batch: BatchRow
    try {
      batch = await prisma.searchBatch.create({
        data: {
          userId,
          searchIds: searches.map((search) => search.id),
          startedAt: now,
          finishedAt: plans.every((plan) => plan.nextRunAt) ? now : null,
          runs: {
            create: plans.map((plan) =>
              plan.nextRunAt
                ? {
                    sourceKey: plan.key,
                    status: 'skipped' as const,
                    nextRunAt: plan.nextRunAt,
                    startedAt: now,
                    finishedAt: now,
                    stats: emptyStats(),
                  }
                : { sourceKey: plan.key, startedAt: now, stats: emptyStats() },
            ),
          },
        },
        include: batchInclude,
      })
    } catch (error) {
      // DB-enforced: one batch in progress per user.
      if (isUniqueViolation(error)) throw new ConflictError('A search is already running.')
      throw error
    }
    try {
      await this.deps.searches.markRun(
        searches.map((search) => search.id),
        now,
      )
    } catch (error) {
      // Only the "last run" date shown in the searches: the batch is already open and must run.
      const logger = this.deps.logger ?? console
      logger.error({ err: error, batchId: batch.id }, 'could not save when the searches ran')
    }

    const runs = batch.runs.filter((run) => run.status === 'running')
    if (runs.length > 0) {
      void this.runInBackground(userId, {
        id: batch.id,
        searches,
        runs: runs.map((run) => ({ id: run.id, sourceKey: run.sourceKey })),
      })
    }
    return toBatch(batch)
  }

  /**
   * "All active companies" (company career sites) becomes the user's active boards right now, so
   * a company approved in "Empresas" joins the searches without editing them. A search left
   * without companies drops that source.
   */
  private async withActiveCompanies(
    userId: string,
    searches: RunnableSearch[],
  ): Promise<RunnableSearch[]> {
    const usesAll = searches.some((search) =>
      search.sources.some(
        (source) => source.key === 'company-boards' && source.options.mode === 'all',
      ),
    )
    if (!usesAll || !this.deps.companyBoards) return searches
    const active = await this.deps.companyBoards.activeBoardIds(userId)
    return searches.map((search) => ({
      ...search,
      sources: search.sources.flatMap((source) => {
        if (source.key !== 'company-boards' || source.options.mode !== 'all') return [source]
        return active.length > 0
          ? [{ ...source, options: { mode: 'selected' as const, boards: active } }]
          : []
      }),
    }))
  }

  /** The user's most recent batch (the progress panel polls it while it runs). */
  async latest(userId: string): Promise<SearchBatch | null> {
    const batch = await this.deps.prisma.searchBatch.findFirst({
      where: { userId },
      orderBy: { startedAt: 'desc' },
      include: batchInclude,
    })
    return batch ? toBatch(batch) : null
  }

  /** Never throws: nobody waits for it, and an unhandled rejection would stop the API. */
  private async runInBackground(userId: string, batch: BatchToRun): Promise<void> {
    try {
      await this.deps.retention?.purgeQuietly() // never throws
      await this.discoverCompanies(userId, batch)
      const searches = await this.withActiveCompanies(userId, batch.searches)
      const blockedCompanies = (await this.deps.profile?.blockedCompanies(userId)) ?? []
      await this.deps.runner.executeBatch({ ...batch, searches, blockedCompanies }) // never throws
    } catch (error) {
      // An open batch would block the user's next searches.
      await this.deps.runner.failBatch(batch.id, error) // never throws
    }
  }

  /**
   * Before fetching the company career sites, finds new companies in Hacker News (at most once a
   * week) for the searches that use "all active companies". The progress shows on that source.
   */
  private async discoverCompanies(userId: string, batch: BatchToRun): Promise<void> {
    const run = batch.runs.find((candidate) => candidate.sourceKey === 'company-boards')
    const usesAll = batch.searches.some((search) =>
      search.sources.some(
        (source) => source.key === 'company-boards' && source.options.mode === 'all',
      ),
    )
    if (!run || !usesAll || !this.deps.companyBoards) return

    const { prisma } = this.deps
    const setStage = (stage: string | null) =>
      prisma.ingestionRun.update({ where: { id: run.id }, data: { stage } }).catch(() => {})
    try {
      await this.deps.companyBoards.discoverIfDue(userId, (stage) => void setStage(stage))
    } catch {
      // Never stops the search (discoverIfDue already logs).
    }
    await setStage(null) // back in the queue until its turn
  }

  /** When the source may be fetched again, or null if it can run now. */
  private async nextRunAt(userId: string, sourceKey: string, now: Date): Promise<Date | null> {
    const last = await this.deps.prisma.ingestionRun.findFirst({
      where: { sourceKey, status: { not: 'skipped' }, batch: { userId } },
      orderBy: { startedAt: 'desc' },
      select: { startedAt: true },
    })
    if (!last) return null
    const next = new Date(
      last.startedAt.getTime() + this.deps.registry.get(sourceKey).minIntervalMs,
    )
    return next > now ? next : null
  }
}

function toBatch(batch: BatchRow): SearchBatch {
  return {
    id: batch.id,
    status: batch.finishedAt ? 'finished' : 'running',
    searchIds: batch.searchIds,
    startedAt: batch.startedAt.toISOString(),
    finishedAt: batch.finishedAt?.toISOString() ?? null,
    runs: batch.runs.map(toRun),
  }
}

function toRun(run: RunRow): IngestionRun {
  const stats = ingestionStatsSchema.safeParse(run.stats)
  return {
    id: run.id,
    sourceKey: run.sourceKey,
    sourceName: run.source.name,
    status: run.status,
    stage: run.stage,
    processed: run.processed,
    startedAt: run.startedAt.toISOString(),
    finishedAt: run.finishedAt?.toISOString() ?? null,
    nextRunAt: run.nextRunAt?.toISOString() ?? null,
    stats: stats.success ? stats.data : emptyStats(),
    error: run.error,
  }
}
