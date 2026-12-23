import { readFileSync } from 'node:fs'
import { describe, expect, it, vi } from 'vitest'
import type { Prisma } from '../../infra/prisma.js'
import { ConflictError } from '../../shared/errors.js'
import { StorageService } from './storage.service.js'

const MB = 1024 * 1024
const policy = { maxPostingAgeDays: 30, unseenDays: 30, maxAgeDays: 60 }

function setup({ running = 0, removed = { jobs: 3, rawPostings: 5, companies: 1 } } = {}) {
  let size = 12 * MB
  const prisma = {
    $queryRaw: vi.fn(async (strings: TemplateStringsArray) =>
      strings.join('').includes('pg_database_size')
        ? [{ bytes: BigInt(size) }]
        : [
            { name: 'raw_job_postings', bytes: BigInt(MB) },
            { name: 'jobs', bytes: BigInt(MB / 2) },
          ],
    ),
    $executeRawUnsafe: vi.fn(async (_sql: string) => {
      size = 11 * MB
      return 0
    }),
    job: { count: vi.fn(async (args?: { where?: unknown }) => (args?.where ? 2 : 58)) },
    jobListing: {
      groupBy: vi.fn(async () => [
        { sourceKey: 'remotive', _count: { _all: 17 } },
        { sourceKey: 'github-issues', _count: { _all: 39 } },
      ]),
    },
    jobSource: {
      findMany: vi.fn(async () => [
        { key: 'remotive', name: 'Remotive' },
        { key: 'github-issues', name: 'GitHub (vagas da comunidade)' },
      ]),
    },
    ingestionRun: { count: vi.fn(async () => running) },
  }
  const retention = {
    policy,
    preview: vi.fn(async () => ({ jobs: 3, rawPostings: 4 })),
    purge: vi.fn(async () => removed),
  }
  const service = new StorageService({
    prisma: prisma as unknown as Prisma,
    retention,
    limitBytes: 500 * MB,
  })
  return { service, prisma, retention }
}

describe('StorageService.summary', () => {
  it('reports the database size, jobs by source and the estimate', async () => {
    const { service } = setup()

    const summary = await service.summary()

    expect(summary.database).toEqual({
      usedBytes: 12 * MB,
      limitBytes: 500 * MB,
      appBytes: 1.5 * MB,
    })
    expect(summary.level).toBe('ok')
    expect(summary.jobs).toEqual({
      total: 58,
      kept: 2,
      bySource: [
        { key: 'github-issues', name: 'GitHub (vagas da comunidade)', count: 39 },
        { key: 'remotive', name: 'Remotive', count: 17 },
      ],
    })
    expect(summary.estimate.remainingJobs).toBeGreaterThan(20_000)
    expect(summary.retention).toEqual(policy)
  })
})

describe('StorageService.cleanup', () => {
  it('purges and compacts the tables, reporting the size before and after', async () => {
    const { service, prisma } = setup()

    const result = await service.cleanup()

    expect(result).toEqual({
      jobs: 3,
      rawPostings: 5,
      companies: 1,
      usedBytesBefore: 12 * MB,
      usedBytesAfter: 11 * MB,
    })
    expect(prisma.$executeRawUnsafe).toHaveBeenCalledWith('VACUUM FULL rumo."raw_job_postings"')
  })

  it('only compacts tables that exist in the schema (the names go in raw SQL)', async () => {
    const { service, prisma } = setup()
    const schema = readFileSync(new URL('../../../prisma/schema.prisma', import.meta.url), 'utf8')
    const models = schema.match(/^model \w+ \{[\s\S]*?^\}/gm) ?? []
    const tables = models.map((model) => model.match(/@@map\("(\w+)"\)/)?.[1])

    await service.cleanup()

    const compacted = prisma.$executeRawUnsafe.mock.calls.map(
      ([sql]) => sql.match(/^VACUUM FULL rumo\."(\w+)"$/)?.[1],
    )
    expect(compacted).toContain('search_jobs')
    expect(compacted.filter((name) => !name || !tables.includes(name))).toEqual([])
  })

  it('skips the compaction when nothing was removed', async () => {
    const { service, prisma } = setup({ removed: { jobs: 0, rawPostings: 0, companies: 0 } })

    await service.cleanup()

    expect(prisma.$executeRawUnsafe).not.toHaveBeenCalled()
  })

  it('refuses while a search is running', async () => {
    const { service, retention } = setup({ running: 1 })

    await expect(service.cleanup()).rejects.toBeInstanceOf(ConflictError)
    expect(retention.purge).not.toHaveBeenCalled()
  })
})
