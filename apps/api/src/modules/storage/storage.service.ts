import type { CleanupPreview, CleanupResult, StorageSummary } from '@rumo/contracts'
import type { Prisma } from '../../infra/prisma.js'
import { ConflictError } from '../../shared/errors.js'
import type { RetentionService } from '../ingestion/retention.service.js'
import { estimateRemainingJobs, storageLevel } from './domain/estimate.js'

/** Rumo's tables that the cleanup shrinks (compacted after removing rows). */
const COMPACTED_TABLES = ['raw_job_postings', 'search_jobs', 'job_listings', 'jobs', 'companies']

/**
 * Database usage against the plan limit, and the manual "free up space" action.
 * Global numbers (whole database): fine while Rumo has a single user — see docs/backlog.md.
 */
export class StorageService {
  constructor(
    private readonly deps: {
      prisma: Prisma
      retention: Pick<RetentionService, 'policy' | 'preview' | 'purge'>
      limitBytes: number
    },
  ) {}

  async summary(): Promise<StorageSummary> {
    const { prisma, limitBytes } = this.deps
    const [usedBytes, tables, total, kept, bySource, sources] = await Promise.all([
      this.databaseSize(),
      prisma.$queryRaw<{ name: string; bytes: bigint }[]>`
        SELECT c.relname AS name, pg_total_relation_size(c.oid) AS bytes
        FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE n.nspname = 'rumo' AND c.relkind = 'r'
        ORDER BY bytes DESC`,
      prisma.job.count(),
      prisma.job.count({ where: { users: { some: {} } } }),
      prisma.jobListing.groupBy({ by: ['sourceKey'], _count: { _all: true } }),
      prisma.jobSource.findMany({ select: { key: true, name: true } }),
    ])

    const appBytes = tables.reduce((sum, table) => sum + Number(table.bytes), 0)
    const sourceName = new Map(sources.map((source) => [source.key, source.name]))
    return {
      database: { usedBytes, limitBytes, appBytes },
      level: storageLevel(usedBytes, limitBytes),
      jobs: {
        total,
        kept,
        bySource: bySource
          .map((group) => ({
            key: group.sourceKey,
            name: sourceName.get(group.sourceKey) ?? group.sourceKey,
            count: group._count._all,
          }))
          .sort((a, b) => b.count - a.count),
      },
      tables: tables.map((table) => ({ name: table.name, bytes: Number(table.bytes) })),
      estimate: estimateRemainingJobs({ usedBytes, limitBytes, appBytes, jobCount: total }),
      retention: this.deps.retention.policy,
    }
  }

  async cleanupPreview(): Promise<CleanupPreview> {
    return this.deps.retention.preview()
  }

  /**
   * Applies the retention policy now and compacts the tables, so the freed space shows up in
   * the database size (Postgres only reuses deleted space otherwise; it doesn't give it back).
   */
  async cleanup(): Promise<CleanupResult> {
    const { prisma, retention } = this.deps
    const running = await prisma.ingestionRun.count({ where: { status: 'running' } })
    if (running > 0) {
      throw new ConflictError('A search is running. Wait for it to finish to free up space.')
    }

    const usedBytesBefore = await this.databaseSize()
    const removed = await retention.purge()
    if (removed.jobs > 0 || removed.rawPostings > 0) {
      // VACUUM can't run inside a transaction: one statement per table, outside of one.
      for (const table of COMPACTED_TABLES) {
        await prisma.$executeRawUnsafe(`VACUUM FULL rumo."${table}"`)
      }
    }
    return { ...removed, usedBytesBefore, usedBytesAfter: await this.databaseSize() }
  }

  private async databaseSize(): Promise<number> {
    const [row] = await this.deps.prisma.$queryRaw<{ bytes: bigint }[]>`
      SELECT pg_database_size(current_database()) AS bytes`
    return Number(row?.bytes ?? 0)
  }
}
