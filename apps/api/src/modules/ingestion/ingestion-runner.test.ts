import { createHash } from 'node:crypto'
import { searchCriteriaSchema } from '@rumo/contracts'
import { describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import type { HttpClient } from '../../infra/http/http-client.js'
import type { Prisma } from '../../infra/prisma.js'
import type {
  FetchContext,
  JobSourceAdapter,
  NormalizedPosting,
  RawPosting,
} from '../job-sources/core/adapter.js'
import { createSourceRegistry } from '../job-sources/core/registry.js'
import type { RunnableSearch } from '../searches/searches.service.js'
import { IngestionRunner } from './ingestion-runner.js'

const RUN_ID = '019abc12-0000-7000-8000-000000000run'
const NORMALIZATION_VERSION = 1

type Payload = {
  title?: string
  broken?: boolean
  postedAt?: string
  applyUrl?: string
  countryCode?: string
  description?: string
}

function normalized(payload: Payload): NormalizedPosting {
  return {
    title: payload.title ?? 'Untitled',
    companyName: 'Acme',
    description: payload.description ?? 'Build APIs.',
    sourceUrl: 'https://example.com/jobs/1',
    applyUrl: payload.applyUrl ?? 'https://example.com/jobs/1',
    locationText: null,
    countryCode: payload.countryCode ?? null,
    workMode: 'remote',
    seniority: null,
    employmentType: 'full_time',
    salary: null,
    postedAt: payload.postedAt ? new Date(payload.postedAt) : null,
  }
}

function fakeAdapter(
  postings: RawPosting[],
  options: {
    key?: string
    fetchError?: Error
    stages?: string[]
    homeCountry?: string
    alwaysCurrent?: boolean
  } = {},
) {
  const adapter: JobSourceAdapter<{ repo?: string }> = {
    key: options.key ?? 'fake',
    optionsSchema: z.object({ repo: z.string().optional() }),
    normalizationVersion: NORMALIZATION_VERSION,
    minIntervalMs: 0,
    ...(options.homeCountry && { homeCountry: options.homeCountry }),
    ...(options.alwaysCurrent && { alwaysCurrent: true }),
    fetch: vi.fn(async function* (_query, { report }: FetchContext) {
      for (const stage of options.stages ?? []) report(stage)
      if (options.fetchError) throw options.fetchError
      yield* postings
    }),
    normalize: vi.fn((posting: RawPosting) => {
      const payload = posting.payload as Payload
      if (payload.broken) throw new Error('unusable payload')
      return normalized(payload)
    }),
  }
  return adapter
}

const hashOf = (payload: object) =>
  createHash('sha256')
    .update(`v${NORMALIZATION_VERSION}:`)
    .update(JSON.stringify(payload))
    .digest('hex')

function search(id: string, criteria: object = {}, sourceKeys = ['fake']): RunnableSearch {
  return {
    id,
    name: id,
    criteria: searchCriteriaSchema.parse(criteria),
    sources: sourceKeys.map((key) => ({ key, options: {} })) as RunnableSearch['sources'],
  }
}

function setup(
  adapters: JobSourceAdapter[],
  stored: { hashes?: Record<string, string>; jobs?: Record<string, string> } = {},
  options: { retention?: boolean } = {},
) {
  const prisma = {
    rawJobPosting: {
      findMany: vi.fn(async ({ where }: { where: { externalId: { in: string[] } } }) =>
        where.externalId.in
          .filter((id) => stored.hashes?.[id])
          .map((id) => ({ externalId: id, payloadHash: stored.hashes?.[id] })),
      ),
      upsert: vi.fn(async (_args: unknown) => ({})),
      updateMany: vi.fn(async (_args: unknown) => ({ count: 0 })),
    },
    searchJob: {
      createMany: vi.fn(async (_args: unknown) => ({ count: 0 })),
      updateMany: vi.fn(async (_args: unknown) => ({ count: 0 })),
    },
    ingestionRun: {
      update: vi.fn(async (_args: unknown) => ({})),
      updateMany: vi.fn(async (_args: unknown) => ({ count: 2 })),
    },
    searchBatch: {
      update: vi.fn(async (_args: unknown) => ({})),
      updateMany: vi.fn(async (_args: unknown) => ({ count: 1 })),
    },
  }
  let nextJob = 0
  const jobs = {
    upsertFromSource: vi.fn(async (_source: string, externalId: string, _job: unknown) => ({
      jobId: stored.jobs?.[externalId] ?? `job-${++nextJob}`,
      outcome: stored.jobs?.[externalId] ? ('updated' as const) : ('created' as const),
    })),
    findJobIdsBySource: vi.fn(
      async (_source: string, ids: string[]) =>
        new Map(ids.filter((id) => stored.jobs?.[id]).map((id) => [id, stored.jobs?.[id] ?? ''])),
    ),
    touchManyFromSource: vi.fn(async (_source: string, _ids: string[]) => {}),
  }
  const http: HttpClient = { getJson: vi.fn() }
  const runner = new IngestionRunner({
    prisma: prisma as unknown as Prisma,
    registry: createSourceRegistry(adapters as JobSourceAdapter[]),
    http,
    jobs,
    ...(options.retention && {
      retention: { maxPostingAgeDays: 30, unseenDays: 30, maxAgeDays: 60 },
    }),
    logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
    closeRetryDelaysMs: [0, 0],
  })
  const runUpdates = () =>
    prisma.ingestionRun.update.mock.calls.map(
      (call) => (call[0] as { data: Record<string, unknown> }).data,
    )
  const finalRun = () =>
    runUpdates().at(-1) as {
      status: string
      stage: string | null
      stats: Record<string, number>
      error: string | null
    }
  const links = () =>
    prisma.searchJob.createMany.mock.calls.flatMap(
      (call) => (call[0] as { data: { searchId: string; jobId: string }[] }).data,
    )
  return { runner, prisma, jobs, runUpdates, finalRun, links }
}

const posting = (id: string, payload: Payload): RawPosting => ({ externalId: id, payload })

describe('IngestionRunner.executeRun', () => {
  it('stores postings that match a search and links them to it; others are not stored', async () => {
    const adapter = fakeAdapter([
      posting('1', { title: 'Backend Engineer (Node.js)' }),
      posting('2', { title: 'Product Designer' }),
    ])
    const { runner, prisma, jobs, finalRun, links } = setup([adapter])

    const stats = await runner.executeRun(RUN_ID, 'fake', [
      search('node', { includeTerms: ['node'] }),
    ])

    expect(stats).toEqual({
      fetched: 2,
      created: 1,
      updated: 0,
      unchanged: 0,
      failed: 0,
      skipped: 0,
      filtered: 1,
    })
    expect(prisma.rawJobPosting.upsert).toHaveBeenCalledOnce()
    expect(jobs.upsertFromSource).toHaveBeenCalledWith(
      'fake',
      '1',
      expect.objectContaining({ title: 'Backend Engineer (Node.js)' }),
    )
    expect(links()).toEqual([{ searchId: 'node', jobId: 'job-1' }])
    expect(finalRun()).toMatchObject({ status: 'succeeded', stage: null, error: null })
  })

  it('links a posting to every search it matches (fetched once)', async () => {
    const adapter = fakeAdapter([posting('1', { title: 'Senior Java Engineer' })])
    const { runner, links } = setup([adapter])

    await runner.executeRun(RUN_ID, 'fake', [
      search('java', { includeTerms: ['java'] }),
      search('any'),
      search('node', { includeTerms: ['node'] }),
    ])

    expect(adapter.fetch).toHaveBeenCalledOnce()
    expect(links()).toEqual([
      { searchId: 'java', jobId: 'job-1' },
      { searchId: 'any', jobId: 'job-1' },
    ])
  })

  it('does not store postings of companies the user avoids', async () => {
    const adapter = fakeAdapter([posting('1', { title: 'Backend Engineer' })])
    const { runner, jobs } = setup([adapter])

    const stats = await runner.executeRun(RUN_ID, 'fake', [search('any')], ['acme'])

    expect(stats).toMatchObject({ fetched: 1, filtered: 1, created: 0 })
    expect(jobs.upsertFromSource).not.toHaveBeenCalled()
  })

  it('does not store postings only for people in the US, unless they hire from abroad', async () => {
    const usOnly = 'Must be authorized to work in the US.'
    const adapter = fakeAdapter([
      posting('1', { title: 'Backend Engineer', description: usOnly }),
      posting('2', { title: 'Backend Engineer', description: `${usOnly} We also hire in LATAM.` }),
    ])
    const { runner, jobs } = setup([adapter])

    const stats = await runner.executeRun(RUN_ID, 'fake', [search('any')])

    expect(stats).toMatchObject({ fetched: 2, filtered: 1, created: 1 })
    expect(jobs.upsertFromSource).toHaveBeenCalledTimes(1)
  })

  it('passes the union of terms and the options of every search to the source', async () => {
    const adapter = fakeAdapter([])
    const { runner } = setup([adapter])
    const withRepo = (id: string, repo: string, terms: string[]) => ({
      ...search(id, { includeTerms: terms }),
      sources: [{ key: 'fake', options: { repo } }] as unknown as RunnableSearch['sources'],
    })

    await runner.executeRun(RUN_ID, 'fake', [
      withRepo('a', 'one', ['node', 'java']),
      withRepo('b', 'two', ['java']),
    ])

    expect(vi.mocked(adapter.fetch).mock.calls[0]?.[0]).toMatchObject({
      terms: ['node', 'java'],
      options: [{ repo: 'one' }, { repo: 'two' }],
      postedAfter: null,
    })
  })

  it('touches unchanged postings in bulk without rewriting them', async () => {
    const payload = { title: 'Backend Engineer' }
    const adapter = fakeAdapter([posting('1', payload)])
    const { runner, prisma, jobs, links } = setup([adapter], {
      hashes: { '1': hashOf(payload) },
      jobs: { '1': 'job-existing' },
    })

    const stats = await runner.executeRun(RUN_ID, 'fake', [search('any')])

    expect(stats).toMatchObject({ fetched: 1, unchanged: 1, created: 0, updated: 0 })
    expect(jobs.upsertFromSource).not.toHaveBeenCalled()
    expect(prisma.rawJobPosting.upsert).not.toHaveBeenCalled()
    expect(jobs.touchManyFromSource).toHaveBeenCalledWith('fake', ['1'])
    expect(prisma.rawJobPosting.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { sourceKey: 'fake', externalId: { in: ['1'] } } }),
    )
    expect(links()).toEqual([{ searchId: 'any', jobId: 'job-existing' }])
  })

  it('re-creates the job when the payload is unchanged but the job is missing', async () => {
    const payload = { title: 'Backend Engineer' }
    const adapter = fakeAdapter([posting('1', payload)])
    const { runner, jobs } = setup([adapter], { hashes: { '1': hashOf(payload) } })

    const stats = await runner.executeRun(RUN_ID, 'fake', [search('any')])

    expect(stats).toMatchObject({ created: 1, unchanged: 0 })
    expect(jobs.upsertFromSource).toHaveBeenCalledOnce()
  })

  it('updates a stored job whose payload changed', async () => {
    const adapter = fakeAdapter([posting('1', { title: 'Backend Engineer II' })])
    const { runner } = setup([adapter], {
      hashes: { '1': 'old-hash' },
      jobs: { '1': 'job-existing' },
    })

    expect(await runner.executeRun(RUN_ID, 'fake', [search('any')])).toMatchObject({
      updated: 1,
    })
  })

  it('counts a broken posting as failed and keeps going', async () => {
    const adapter = fakeAdapter([
      posting('1', { broken: true }),
      posting('2', { title: 'Backend Engineer' }),
    ])
    const { runner, finalRun } = setup([adapter])

    const stats = await runner.executeRun(RUN_ID, 'fake', [search('any')])

    expect(stats).toMatchObject({ fetched: 2, created: 1, failed: 1 })
    expect(finalRun().status).toBe('succeeded')
    expect(finalRun().error).toContain('1: unusable payload')
  })

  it('rejects normalized data that breaks the job schema (e.g. javascript: links)', async () => {
    const adapter = fakeAdapter([posting('1', { title: 'Dev', applyUrl: 'javascript:alert(1)' })])
    const { runner, jobs, finalRun } = setup([adapter])

    await runner.executeRun(RUN_ID, 'fake', [search('any')])

    expect(jobs.upsertFromSource).not.toHaveBeenCalled()
    expect(finalRun()).toMatchObject({ status: 'failed' })
  })

  it('marks the run as failed when the source request fails', async () => {
    const adapter = fakeAdapter([], { fetchError: new Error('HTTP 503') })
    const { runner, finalRun } = setup([adapter])

    await runner.executeRun(RUN_ID, 'fake', [search('any')])

    expect(finalRun()).toMatchObject({ status: 'failed', error: 'HTTP 503', stage: null })
  })

  it('keeps what the source sent before failing', async () => {
    const adapter = fakeAdapter([])
    adapter.fetch = async function* () {
      yield posting('1', { title: 'Job A' })
      throw new Error('1 of 2 companies failed')
    }
    const { runner, finalRun, links } = setup([adapter])

    await runner.executeRun(RUN_ID, 'fake', [search('any')])

    expect(links()).toEqual([{ searchId: 'any', jobId: 'job-1' }])
    expect(finalRun()).toMatchObject({
      status: 'failed',
      error: '1 of 2 companies failed',
      stats: { fetched: 1, created: 1 },
    })
  })

  it('writes what the source reports as the run stage (progress panel)', async () => {
    const adapter = fakeAdapter([], { stages: ['backend-br/vagas', 'backend-br/vagas · página 2'] })
    const { runner, runUpdates } = setup([adapter])

    await runner.executeRun(RUN_ID, 'fake', [search('any')])

    const stages = runUpdates().map((data) => data.stage)
    expect(stages).toEqual([
      'Conectando…',
      'backend-br/vagas',
      'backend-br/vagas · página 2',
      null, // final state
    ])
  })

  it("uses the source's home country for searches located in Brazil", async () => {
    const postings = [posting('1', { title: 'Backend Dev' })]
    const brazil = [search('br', { locations: ['brazil'] })]

    const community = setup([fakeAdapter(postings, { homeCountry: 'BR' })])
    expect(await community.runner.executeRun(RUN_ID, 'fake', brazil)).toMatchObject({ created: 1 })

    const worldwide = setup([fakeAdapter(postings)])
    expect(await worldwide.runner.executeRun(RUN_ID, 'fake', brazil)).toMatchObject({
      filtered: 1,
    })
  })
})

describe('retention: postings published too long ago', () => {
  const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString()

  it('skips new postings older than the limit without storing anything', async () => {
    const adapter = fakeAdapter([
      posting('old', { title: 'Old Backend Job', postedAt: daysAgo(45) }),
      posting('new', { title: 'Fresh Backend Job', postedAt: daysAgo(3) }),
      posting('undated', { title: 'Undated Backend Job' }),
    ])
    const { runner, prisma, jobs } = setup([adapter], {}, { retention: true })

    const stats = await runner.executeRun(RUN_ID, 'fake', [search('any')])

    expect(stats).toMatchObject({ fetched: 3, created: 2, skipped: 1, failed: 0 })
    expect(prisma.rawJobPosting.upsert).toHaveBeenCalledTimes(2)
    expect(jobs.upsertFromSource).not.toHaveBeenCalledWith('fake', 'old', expect.anything())
    expect(vi.mocked(adapter.fetch).mock.calls[0]?.[0].postedAfter).toBeInstanceOf(Date)
  })

  it('keeps updating an old posting that is already stored (e.g. saved by the user)', async () => {
    const adapter = fakeAdapter([posting('old', { title: 'Saved Job', postedAt: daysAgo(45) })])
    const { runner } = setup([adapter], { jobs: { old: 'job-saved' } }, { retention: true })

    expect(await runner.executeRun(RUN_ID, 'fake', [search('any')])).toMatchObject({
      skipped: 0,
      updated: 1,
    })
  })
})

describe('retention: sources that only list open jobs (company career boards)', () => {
  it('keeps old postings: an old posting on a career board is still an open job', async () => {
    const old = new Date(Date.now() - 90 * 86_400_000).toISOString()
    const adapter = fakeAdapter(
      [posting('1', { title: 'Forward Deployed Engineer', postedAt: old })],
      {
        alwaysCurrent: true,
      },
    )
    const { runner } = setup([adapter], {}, { retention: true })

    expect(await runner.executeRun(RUN_ID, 'fake', [search('any')])).toMatchObject({
      created: 1,
      skipped: 0,
    })
    expect(vi.mocked(adapter.fetch).mock.calls[0]?.[0].postedAfter).toBeNull()
  })
})

describe('IngestionRunner.executeBatch', () => {
  it('runs each source with the searches that use it, in order, then closes the batch', async () => {
    const first = fakeAdapter([posting('1', { title: 'Job A' })], { key: 'first' })
    const second = fakeAdapter([posting('2', { title: 'Job B' })], { key: 'second' })
    const { runner, prisma, links } = setup([first, second])
    const both = search('both', {}, ['first', 'second'])
    const onlySecond = search('second-only', {}, ['second'])

    await runner.executeBatch({
      id: 'batch-1',
      searches: [both, onlySecond],
      runs: [
        { id: 'run-1', sourceKey: 'first' },
        { id: 'run-2', sourceKey: 'second' },
      ],
    })

    expect(links()).toEqual([
      { searchId: 'both', jobId: 'job-1' },
      { searchId: 'both', jobId: 'job-2' },
      { searchId: 'second-only', jobId: 'job-2' },
    ])
    expect(prisma.searchBatch.update).toHaveBeenCalledWith({
      where: { id: 'batch-1' },
      data: { finishedAt: expect.any(Date) },
    })
  })
})

describe('IngestionRunner: database failures', () => {
  const batch = {
    id: 'batch-1',
    searches: [search('both', {}, ['first', 'second'])],
    runs: [
      { id: 'run-1', sourceKey: 'first' },
      { id: 'run-2', sourceKey: 'second' },
    ],
  }
  const closedRuns = (reason: string) => ({
    where: { batchId: 'batch-1', status: 'running' },
    data: { status: 'failed', finishedAt: expect.any(Date), stage: null, error: reason },
  })

  it('goes on to the next source and closes the batch when an outcome cannot be saved', async () => {
    const first = fakeAdapter([], { key: 'first' })
    const second = fakeAdapter([posting('2', { title: 'Job B' })], { key: 'second' })
    const { runner, prisma, links } = setup([first, second])
    prisma.ingestionRun.update.mockImplementation(async (args: unknown) => {
      const { where, data } = args as { where: { id: string }; data: { finishedAt?: Date } }
      if (where.id === 'run-1' && data.finishedAt) throw new Error('database down')
      return {}
    })

    await runner.executeBatch(batch)

    expect(links()).toEqual([{ searchId: 'both', jobId: 'job-1' }])
    expect(prisma.ingestionRun.updateMany).toHaveBeenCalledWith(
      closedRuns('The result of this source could not be saved'),
    )
    expect(prisma.searchBatch.update).toHaveBeenCalledOnce()
  })

  it('tries again to close the batch, and gives up without throwing', async () => {
    const { runner, prisma } = setup([])
    prisma.searchBatch.update.mockRejectedValueOnce(new Error('database down'))
    await runner.failBatch('batch-1', new Error('could not read the blocked companies'))
    expect(prisma.searchBatch.update).toHaveBeenCalledTimes(2)
    expect(prisma.ingestionRun.updateMany).toHaveBeenLastCalledWith(
      closedRuns('could not read the blocked companies'),
    )

    prisma.searchBatch.update.mockClear()
    prisma.searchBatch.update.mockRejectedValue(new Error('database down'))
    await expect(runner.failBatch('batch-1', new Error('x'))).resolves.toBeUndefined()
    expect(prisma.searchBatch.update).toHaveBeenCalledTimes(3)
  })
})

describe('IngestionRunner.recoverInterruptedRuns', () => {
  it('fails runs and closes batches left unfinished by a previous process', async () => {
    const { runner, prisma } = setup([])

    expect(await runner.recoverInterruptedRuns()).toBe(2)
    expect(prisma.ingestionRun.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { status: 'running' } }),
    )
    expect(prisma.searchBatch.updateMany).toHaveBeenCalledWith({
      where: { finishedAt: null },
      data: { finishedAt: expect.any(Date) },
    })
  })
})
