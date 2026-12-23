import { createHash } from 'node:crypto'
import type { IngestionStats, RetentionPolicy } from '@rumo/contracts'
import type { HttpClient } from '../../infra/http/http-client.js'
import type { Prisma } from '../../infra/prisma.js'
import type { JobSourceAdapter, RawPosting } from '../job-sources/core/adapter.js'
import type { SourceRegistry } from '../job-sources/core/registry.js'
import { normalizeCompanyName } from '../jobs/domain/company-name.js'
import { isUsOnlyJob } from '../jobs/domain/hiring-region.js'
import {
  isTooOldToIngest,
  type RetentionCutoffs,
  retentionCutoffs,
} from '../jobs/domain/retention.js'
import { type SourceJob, sourceJobSchema } from '../jobs/domain/source-job.js'
import type { JobsService } from '../jobs/jobs.service.js'
import {
  type CompiledCriteria,
  compileCriteria,
  matchesCriteria,
} from '../searches/domain/criteria.js'
import type { RunnableSearch } from '../searches/searches.service.js'

type Logger = Pick<Console, 'info' | 'warn' | 'error'>

/** A batch ready to execute: the searches and the runs (sources) to fetch, in order. */
export type BatchToRun = {
  id: string
  searches: RunnableSearch[]
  runs: { id: string; sourceKey: string }[]
  /** Companies the user never wants to see (normalized names): their postings are not stored. */
  blockedCompanies?: string[]
}

type Target = { id: string; criteria: CompiledCriteria }
type Candidate = { posting: RawPosting; job: SourceJob; searchIds: string[]; hash: string }
type RunState = { stats: IngestionStats; itemErrors: string[]; blocked: ReadonlySet<string> }

/** Postings are written in chunks: a few queries per chunk instead of several per posting. */
const CHUNK_SIZE = 50
/** How often the progress (stage, processed) is written while a run goes on. */
const PROGRESS_INTERVAL_MS = 1_000
/** How many item errors are kept in the run's `error` summary. */
const MAX_ERRORS_IN_SUMMARY = 5
/**
 * Waits before trying again to close a batch: an open one blocks the user's next searches until
 * the API restarts, so a short database outage must not leave it behind.
 */
const CLOSE_RETRY_DELAYS_MS = [1_000, 5_000, 30_000]

export const emptyStats = (): IngestionStats => ({
  fetched: 0,
  created: 0,
  updated: 0,
  unchanged: 0,
  failed: 0,
  skipped: 0,
  filtered: 0,
})

/**
 * Executes batches ("Buscar vagas"): each source is fetched once for every search that uses it;
 * every posting is normalized, validated and checked against each search's criteria. Postings
 * that match no search are not stored. Matching ones keep their raw payload, become jobs (via
 * the jobs module) and are linked to the searches they match. One bad posting is counted as
 * failed without stopping the run. Every step is idempotent.
 */
export class IngestionRunner {
  constructor(
    private readonly deps: {
      prisma: Prisma
      registry: SourceRegistry
      http: HttpClient
      jobs: Pick<JobsService, 'upsertFromSource' | 'findJobIdsBySource' | 'touchManyFromSource'>
      /** Without it, postings of any age are ingested. */
      retention?: RetentionPolicy
      logger?: Logger
      closeRetryDelaysMs?: number[]
    },
  ) {}

  private get logger(): Logger {
    return this.deps.logger ?? console
  }

  /** Runs every source of the batch in order, then closes the batch. Never throws. */
  async executeBatch(batch: BatchToRun): Promise<void> {
    for (const run of batch.runs) {
      const searches = batch.searches.filter((search) =>
        search.sources.some((source) => source.key === run.sourceKey),
      )
      await this.executeRun(run.id, run.sourceKey, searches, batch.blockedCompanies)
    }
    // Every run already has its outcome, unless writing it failed.
    await this.closeBatch(batch.id, 'The result of this source could not be saved')
  }

  /** Closes a batch that failed before (or while) fetching its sources. Never throws. */
  async failBatch(batchId: string, error: unknown): Promise<void> {
    this.logger.error({ err: error, batchId }, 'search batch failed')
    await this.closeBatch(batchId, describe(error))
  }

  /** Runs still open become failed (with `reason`) and the batch is finished. Never throws. */
  private async closeBatch(batchId: string, reason: string): Promise<void> {
    const { prisma, closeRetryDelaysMs = CLOSE_RETRY_DELAYS_MS } = this.deps
    for (let attempt = 0; ; attempt++) {
      try {
        const finishedAt = new Date()
        await prisma.ingestionRun.updateMany({
          where: { batchId, status: 'running' },
          data: { status: 'failed', finishedAt, stage: null, error: reason },
        })
        await prisma.searchBatch.update({ where: { id: batchId }, data: { finishedAt } })
        return
      } catch (error) {
        const delay = closeRetryDelaysMs[attempt]
        if (delay === undefined) {
          this.logger.error({ err: error, batchId }, 'could not close the search batch')
          return
        }
        this.logger.warn({ err: error, batchId, delay }, 'closing the search batch again soon')
        await new Promise((resolve) => setTimeout(resolve, delay))
      }
    }
  }

  /** Fetches one source for the given searches and records the outcome. Never throws. */
  async executeRun(
    runId: string,
    sourceKey: string,
    searches: RunnableSearch[],
    blockedCompanies: string[] = [],
  ): Promise<IngestionStats> {
    const { prisma, registry, http } = this.deps
    const state: RunState = {
      stats: emptyStats(),
      itemErrors: [],
      blocked: new Set(blockedCompanies),
    }
    const progress = new Progress((data) =>
      prisma.ingestionRun.update({ where: { id: runId }, data }),
    )
    let fatal: string | null = null

    try {
      await prisma.ingestionRun.update({
        where: { id: runId },
        data: { startedAt: new Date(), stage: 'Conectando…' },
      })
      const adapter = registry.get(sourceKey)
      const targets = searches.map((search) => ({
        id: search.id,
        criteria: compileCriteria(search.criteria),
      }))
      // Sources that only list open jobs skip the "published too long ago" rule.
      const cutoffs =
        this.deps.retention && !adapter.alwaysCurrent
          ? retentionCutoffs(this.deps.retention, new Date())
          : null
      const query = {
        terms: [...new Set(searches.flatMap((search) => search.criteria.includeTerms))],
        options: searches.map((search) =>
          adapter.optionsSchema.parse(
            search.sources.find((source) => source.key === sourceKey)?.options ?? {},
          ),
        ),
        postedAfter: cutoffs?.postedBefore ?? null,
      }

      let chunk: RawPosting[] = []
      const report = (stage: string) => progress.update({ stage })
      try {
        for await (const posting of adapter.fetch(query, { http, report })) {
          state.stats.fetched++
          chunk.push(posting)
          if (chunk.length >= CHUNK_SIZE) {
            const full = chunk
            chunk = []
            await this.processChunk(adapter, full, targets, cutoffs, state)
            progress.update({ processed: state.stats.fetched })
          }
        }
      } finally {
        // Also when the source fails midway: what it already sent is kept.
        if (chunk.length > 0) await this.processChunk(adapter, chunk, targets, cutoffs, state)
      }
    } catch (error) {
      fatal = describe(error)
      this.logger.error({ err: error, runId, sourceKey }, 'ingestion run failed')
    }

    const { stats, itemErrors } = state
    const everythingFailed = stats.failed > 0 && stats.failed === stats.fetched
    await progress.settle() // no late progress write after the final state
    try {
      await prisma.ingestionRun.update({
        where: { id: runId },
        data: {
          status: fatal || everythingFailed ? 'failed' : 'succeeded',
          finishedAt: new Date(),
          stage: null,
          processed: stats.fetched,
          stats,
          error:
            fatal ?? (itemErrors.length > 0 ? `Failed items: ${itemErrors.join(' | ')}` : null),
        },
      })
    } catch (error) {
      // The next sources still run; closing the batch closes this run too.
      this.logger.error({ err: error, runId, sourceKey }, 'could not save the run outcome')
    }
    return stats
  }

  /**
   * Runs and batches left unfinished by a previous process (crash/restart) will never finish:
   * close them so they don't block new searches (one batch in progress per user).
   */
  async recoverInterruptedRuns(): Promise<number> {
    const { prisma } = this.deps
    const now = new Date()
    const { count } = await prisma.ingestionRun.updateMany({
      where: { status: 'running' },
      data: {
        status: 'failed',
        finishedAt: now,
        stage: null,
        error: 'Interrupted: the API restarted while this run was in progress',
      },
    })
    await prisma.searchBatch.updateMany({ where: { finishedAt: null }, data: { finishedAt: now } })
    if (count > 0) this.logger.warn({ count }, 'marked interrupted ingestion runs as failed')
    return count
  }

  private async processChunk(
    adapter: JobSourceAdapter,
    postings: RawPosting[],
    targets: Target[],
    cutoffs: RetentionCutoffs | null,
    { stats, itemErrors, blocked }: RunState,
  ): Promise<void> {
    const { prisma, jobs } = this.deps
    const fail = (posting: RawPosting, error: unknown) => {
      stats.failed++
      if (itemErrors.length < MAX_ERRORS_IN_SUMMARY) {
        itemErrors.push(`${posting.externalId || '(no id)'}: ${describe(error)}`)
      }
    }

    // 1. Normalize and match, without touching the database.
    const candidates: Candidate[] = []
    for (const posting of postings) {
      try {
        if (!posting.externalId) throw new Error('posting without an id')
        const job = sourceJobSchema.parse(adapter.normalize(posting))
        if (blocked.size > 0 && blocked.has(normalizeCompanyName(job.companyName))) {
          stats.filtered++ // a company the user avoids: not stored
          continue
        }
        if (isUsOnlyJob(job, adapter.homeCountry ?? null)) {
          stats.filtered++ // only for people in the US ("authorized to work in the US"…)
          continue
        }
        const searchIds = targets
          .filter((target) => matchesCriteria(job, target.criteria, adapter.homeCountry ?? null))
          .map((target) => target.id)
        if (searchIds.length === 0) {
          stats.filtered++ // matches none of the searches: not stored
          continue
        }
        const hash = hashPayload(adapter.normalizationVersion, posting.payload)
        candidates.push({ posting, job, searchIds, hash })
      } catch (error) {
        fail(posting, error)
      }
    }
    if (candidates.length === 0) return

    // 2. What is already stored, for the whole chunk.
    const externalIds = candidates.map((candidate) => candidate.posting.externalId)
    const [raws, jobIds] = await Promise.all([
      prisma.rawJobPosting.findMany({
        where: { sourceKey: adapter.key, externalId: { in: externalIds } },
        select: { externalId: true, payloadHash: true },
      }),
      jobs.findJobIdsBySource(adapter.key, externalIds),
    ])
    const storedHash = new Map(raws.map((raw) => [raw.externalId, raw.payloadHash]))

    // 3. New or changed postings are written one by one; unchanged ones in bulk.
    const unchanged: string[] = []
    const links = new Map<string, string[]>() // searchId → jobIds
    for (const { posting, job, searchIds, hash } of candidates) {
      const { externalId } = posting
      try {
        let jobId = jobIds.get(externalId)
        // Published too long ago: not worth storing, unless the job is already here (e.g. saved).
        if (!jobId && cutoffs && isTooOldToIngest(job.postedAt, cutoffs)) {
          stats.skipped++
          continue
        }
        if (jobId && storedHash.get(externalId) === hash) {
          unchanged.push(externalId)
          stats.unchanged++
        } else {
          await prisma.rawJobPosting.upsert({
            where: { sourceKey_externalId: { sourceKey: adapter.key, externalId } },
            create: {
              sourceKey: adapter.key,
              externalId,
              payload: posting.payload as object,
              payloadHash: hash,
            },
            update: {
              payload: posting.payload as object,
              payloadHash: hash,
              lastFetchedAt: new Date(),
            },
          })
          const result = await jobs.upsertFromSource(adapter.key, externalId, job)
          jobId = result.jobId
          stats[result.outcome]++
        }
        for (const searchId of searchIds)
          links.set(searchId, [...(links.get(searchId) ?? []), jobId])
      } catch (error) {
        fail(posting, error)
      }
    }

    const now = new Date()
    if (unchanged.length > 0) {
      await jobs.touchManyFromSource(adapter.key, unchanged)
      await prisma.rawJobPosting.updateMany({
        where: { sourceKey: adapter.key, externalId: { in: unchanged } },
        data: { lastFetchedAt: now },
      })
    }
    for (const [searchId, linkedJobIds] of links) {
      await prisma.searchJob.createMany({
        data: linkedJobIds.map((jobId) => ({ searchId, jobId })),
        skipDuplicates: true,
      })
      await prisma.searchJob.updateMany({
        where: { searchId, jobId: { in: linkedJobIds } },
        data: { lastSeenAt: now },
      })
    }
  }
}

/**
 * Writes the run's progress without slowing it down: a new stage is written right away, the
 * processed counter at most once per second. Writes are serialized and their failures ignored
 * (progress is cosmetic; the final state is written separately).
 */
class Progress {
  private stage: string | undefined
  private processed: number | undefined
  private lastWrite = 0
  private pending: Promise<unknown> = Promise.resolve()

  constructor(
    private readonly write: (data: { stage?: string; processed?: number }) => Promise<unknown>,
  ) {}

  update(change: { stage?: string; processed?: number }): void {
    const stageChanged = change.stage !== undefined && change.stage !== this.stage
    if (change.stage !== undefined) this.stage = change.stage
    if (change.processed !== undefined) this.processed = change.processed
    if (!stageChanged && Date.now() - this.lastWrite < PROGRESS_INTERVAL_MS) return

    this.lastWrite = Date.now()
    const data = { stage: this.stage, processed: this.processed }
    this.pending = this.pending.then(() => this.write(data)).catch(() => {})
  }

  async settle(): Promise<void> {
    await this.pending
  }
}

/** Includes the normalization version: improving `normalize` re-processes existing postings. */
function hashPayload(normalizationVersion: number, payload: unknown): string {
  return createHash('sha256')
    .update(`v${normalizationVersion}:`)
    .update(JSON.stringify(payload))
    .digest('hex')
}

function describe(error: unknown): string {
  if (error && typeof error === 'object' && 'issues' in error && Array.isArray(error.issues)) {
    // Zod: "title: Too small; salary: ..." (short and useful in the run summary)
    return error.issues
      .slice(0, 3)
      .map(
        (issue: { path?: unknown[]; message?: string }) =>
          `${(issue.path ?? []).join('.') || 'payload'}: ${issue.message}`,
      )
      .join('; ')
  }
  return error instanceof Error ? error.message : String(error)
}
