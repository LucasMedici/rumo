import { describe, expect, it, vi } from 'vitest'
import type { Prisma } from '../../infra/prisma.js'
import { RetentionService } from './retention.service.js'

const NOW = new Date('2026-11-29T12:00:00Z')
const policy = { maxPostingAgeDays: 30, unseenDays: 30, maxAgeDays: 60 }

function setup(removedListings: { sourceKey: string; externalId: string }[] = []) {
  const prisma = {
    rawJobPosting: {
      count: vi.fn(async (_args: unknown) => 4),
      deleteMany: vi.fn(async (args: { where: { OR?: unknown[] } }) => ({
        count: args.where.OR ? args.where.OR.length : 3,
      })),
    },
  }
  const jobs = {
    countDisposable: vi.fn(async (_cutoffs: unknown) => 7),
    deleteDisposable: vi.fn(async (_cutoffs: unknown) => ({
      jobs: removedListings.length,
      companies: 1,
      listings: removedListings,
    })),
  }
  const logger = { info: vi.fn(), error: vi.fn() }
  const service = new RetentionService({
    prisma: prisma as unknown as Prisma,
    jobs,
    policy,
    now: () => NOW,
    logger,
  })
  return { service, prisma, jobs, logger }
}

describe('RetentionService', () => {
  it('previews what the policy would remove', async () => {
    const { service, prisma } = setup()

    expect(await service.preview()).toEqual({ jobs: 7, rawPostings: 4 })
    expect(prisma.rawJobPosting.count).toHaveBeenCalledWith({
      where: { lastFetchedAt: { lt: new Date('2026-10-30T12:00:00Z') } },
    })
  })

  it('removes disposable jobs, their raw payloads and stale payloads', async () => {
    const listings = [
      { sourceKey: 'remotive', externalId: '1' },
      { sourceKey: 'github-issues', externalId: 'backend-br/vagas#2' },
    ]
    const { service, prisma, jobs } = setup(listings)

    const result = await service.purge()

    expect(jobs.deleteDisposable).toHaveBeenCalledWith({
      now: NOW,
      postedBefore: new Date('2026-10-30T12:00:00Z'),
      unseenBefore: new Date('2026-10-30T12:00:00Z'),
      foundBefore: new Date('2026-09-30T12:00:00Z'),
    })
    expect(prisma.rawJobPosting.deleteMany).toHaveBeenCalledWith({ where: { OR: listings } })
    expect(result).toEqual({ jobs: 2, rawPostings: 5, companies: 1 })
  })

  it('logs instead of throwing when running in the background', async () => {
    const { service, jobs, logger } = setup()
    jobs.deleteDisposable.mockRejectedValue(new Error('db down'))

    await expect(service.purgeQuietly()).resolves.toBeUndefined()
    expect(logger.error).toHaveBeenCalled()
  })
})
