import type { CleanupPreview, RetentionPolicy } from '@rumo/contracts'
import type { Prisma } from '../../infra/prisma.js'
import { type RetentionCutoffs, retentionCutoffs } from '../jobs/domain/retention.js'
import type { JobsService } from '../jobs/jobs.service.js'

type Logger = Pick<Console, 'info' | 'error'>

export type PurgeResult = { jobs: number; rawPostings: number; companies: number }

/**
 * Applies the retention policy: jobs nobody interacted with (not in any user's list) are removed
 * once closed, too old or published too long ago; source payloads are dropped with their jobs or
 * when the source stopped returning them. Jobs in a user's list are never removed here.
 */
export class RetentionService {
  constructor(
    private readonly deps: {
      prisma: Prisma
      jobs: Pick<JobsService, 'countDisposable' | 'deleteDisposable'>
      policy: RetentionPolicy
      now?: () => Date
      logger?: Logger
    },
  ) {}

  get policy(): RetentionPolicy {
    return this.deps.policy
  }

  cutoffs(): RetentionCutoffs {
    return retentionCutoffs(this.deps.policy, this.deps.now?.() ?? new Date())
  }

  async preview(): Promise<CleanupPreview> {
    const cutoffs = this.cutoffs()
    const [jobs, rawPostings] = await Promise.all([
      this.deps.jobs.countDisposable(cutoffs),
      this.deps.prisma.rawJobPosting.count({ where: staleRaw(cutoffs) }),
    ])
    return { jobs, rawPostings }
  }

  async purge(): Promise<PurgeResult> {
    const { prisma, jobs } = this.deps
    const cutoffs = this.cutoffs()
    const removed = await jobs.deleteDisposable(cutoffs)

    let rawPostings = 0
    for (let index = 0; index < removed.listings.length; index += 200) {
      const chunk = removed.listings.slice(index, index + 200)
      const result = await prisma.rawJobPosting.deleteMany({ where: { OR: chunk } })
      rawPostings += result.count
    }
    rawPostings += (await prisma.rawJobPosting.deleteMany({ where: staleRaw(cutoffs) })).count

    return { jobs: removed.jobs, rawPostings, companies: removed.companies }
  }

  /** For background use (before a search runs): logs failures instead of throwing. */
  async purgeQuietly(): Promise<void> {
    const logger = this.deps.logger ?? console
    try {
      const result = await this.purge()
      if (result.jobs > 0 || result.rawPostings > 0) {
        logger.info({ ...result }, 'retention: removed old data')
      }
    } catch (error) {
      logger.error({ err: error }, 'retention: cleanup failed')
    }
  }
}

/** Payloads the sources stopped returning a while ago. */
function staleRaw(cutoffs: RetentionCutoffs) {
  return { lastFetchedAt: { lt: cutoffs.unseenBefore } }
}
