import type { DiscoverQuery, ImportJobInput } from '@rumo/contracts'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Prisma } from '../../infra/prisma.js'
import { ForbiddenError, NotFoundError, ValidationError } from '../../shared/errors.js'
import { JobsService } from './jobs.service.js'

const USER_ID = '7b0c5a1e-3f2d-4c8b-9a6e-1d2f3a4b5c6d'
const OTHER_USER = '11111111-2222-4333-8444-555555555555'
const JOB_ID = '019abc12-3456-7def-8123-456789abcdef'
const COMPANY_ID = '019abc12-0000-7def-8123-456789abcdef'
const NOW = new Date('2026-11-25T12:00:00Z')

function listEntry(overrides: Record<string, unknown> = {}) {
  return {
    createdAt: NOW,
    status: 'saved' as const,
    statusChangedAt: NOW,
    appliedAt: null as Date | null,
    notes: null as string | null,
    events: [
      {
        id: '019abc12-0000-7000-8000-0000000e0001',
        fromStatus: null,
        toStatus: 'saved',
        createdAt: NOW,
      },
    ],
    ...overrides,
  }
}

function jobRow(overrides: Record<string, unknown> = {}) {
  return {
    id: JOB_ID,
    companyId: COMPANY_ID,
    title: 'Backend Engineer',
    description: 'Build APIs with Node.js and Postgres.',
    locationText: null,
    countryCode: null,
    workMode: null,
    seniority: null,
    employmentType: null,
    salaryMin: null,
    salaryMax: null,
    salaryCurrency: null,
    salaryPeriod: null,
    applyUrl: null,
    status: 'open',
    postedAt: null,
    firstSeenAt: NOW,
    lastSeenAt: NOW,
    closedAt: null,
    createdAt: NOW,
    updatedAt: NOW,
    company: { id: COMPANY_ID, name: 'Acme', normalizedName: 'acme' },
    listings: [
      {
        sourceKey: 'manual',
        importedByUserId: USER_ID,
        url: null,
        source: { key: 'manual', name: 'Manual import' },
      },
    ],
    /** The user's list entry (present = in "Minhas vagas"). */
    users: [listEntry()] as ReturnType<typeof listEntry>[],
    /** First time the user's searches found it (empty = never). */
    searches: [] as { firstSeenAt: Date }[],
    /** The user dismissed it (present = dismissed). */
    dismissals: [] as { createdAt: Date }[],
    skills: [] as string[],
    ...overrides,
  }
}

function userJobRow(jobOverrides: Record<string, unknown> = {}, jobId = JOB_ID) {
  return {
    userId: USER_ID,
    jobId,
    origin: 'imported',
    createdAt: NOW,
    job: jobRow({ id: jobId, ...jobOverrides }),
  }
}

function fakePrisma() {
  const db = {
    company: { upsert: vi.fn().mockResolvedValue({ id: COMPANY_ID }) },
    job: {
      create: vi.fn().mockResolvedValue({ id: JOB_ID }),
      update: vi.fn().mockResolvedValue({}),
      findFirst: vi.fn().mockResolvedValue(jobRow()),
      findMany: vi.fn().mockResolvedValue([]),
      count: vi.fn().mockResolvedValue(0),
    },
    jobListing: {
      create: vi.fn().mockResolvedValue({}),
      updateMany: vi.fn().mockResolvedValue({ count: 1 }),
    },
    userJob: {
      create: vi.fn().mockResolvedValue({ status: 'saved', appliedAt: null }),
      findMany: vi.fn().mockResolvedValue([]),
      findUnique: vi.fn().mockResolvedValue(null as Record<string, unknown> | null),
      update: vi.fn().mockResolvedValue({}),
      upsert: vi.fn().mockResolvedValue({}),
      deleteMany: vi.fn().mockResolvedValue({ count: 1 }),
      groupBy: vi.fn().mockResolvedValue([] as { status: string; _count: { _all: number } }[]),
    },
    applicationEvent: { create: vi.fn().mockResolvedValue({}) },
    dismissedJob: {
      upsert: vi.fn().mockResolvedValue({}),
      deleteMany: vi.fn().mockResolvedValue({ count: 1 }),
    },
    $transaction: vi.fn(),
  }
  db.$transaction.mockImplementation((fn: (tx: typeof db) => unknown) => fn(db))
  return db
}

let db: ReturnType<typeof fakePrisma>
let service: JobsService
beforeEach(() => {
  db = fakePrisma()
  service = new JobsService(db as unknown as Prisma)
})

describe('importManual', () => {
  const input: ImportJobInput = {
    title: 'Backend Engineer',
    companyName: '  Acme,   Inc. ',
    description: 'Build APIs with Node.js and Postgres.',
    applyUrl: 'https://acme.com/jobs/1',
  }

  it('upserts the company by normalized name, keeping a clean display name', async () => {
    await service.importManual(USER_ID, input)

    expect(db.company.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { normalizedName: 'acme' },
        create: { name: 'Acme, Inc.', normalizedName: 'acme' },
        update: {},
      }),
    )
  })

  it('creates job, manual listing and user link in one transaction', async () => {
    await service.importManual(USER_ID, input)

    expect(db.$transaction).toHaveBeenCalledTimes(1)
    expect(db.job.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        companyId: COMPANY_ID,
        title: 'Backend Engineer',
        applyUrl: 'https://acme.com/jobs/1',
        workMode: null,
        salaryMin: null,
      }),
    })
    expect(db.jobListing.create).toHaveBeenCalledWith({
      data: {
        jobId: JOB_ID,
        sourceKey: 'manual',
        externalId: JOB_ID,
        url: 'https://acme.com/jobs/1',
        importedByUserId: USER_ID,
      },
    })
    expect(db.userJob.create).toHaveBeenCalledWith({
      data: { userId: USER_ID, jobId: JOB_ID, origin: 'imported' },
    })
  })

  it('returns the created job as editable', async () => {
    const job = await service.importManual(USER_ID, input)

    expect(job).toMatchObject({ id: JOB_ID, editable: true, company: { name: 'Acme' } })
  })
})

describe('listForUser', () => {
  const ids = [
    '019abc12-0000-7000-8000-000000000003',
    '019abc12-0000-7000-8000-000000000002',
    '019abc12-0000-7000-8000-000000000001',
  ]

  it('returns a next cursor when there are more items', async () => {
    db.userJob.findMany.mockResolvedValue(ids.map((id) => userJobRow({}, id)))

    const page = await service.listForUser(USER_ID, { limit: 2 })

    expect(page.items.map((job) => job.id)).toEqual(ids.slice(0, 2))
    expect(page.nextCursor).toBe(`${NOW.toISOString()}_${ids[1]}`)
    expect(db.userJob.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: USER_ID }, take: 3 }),
    )
  })

  it('filters by application status and counts every status of the list', async () => {
    db.userJob.groupBy.mockResolvedValue([
      { status: 'saved', _count: { _all: 5 } },
      { status: 'applied', _count: { _all: 2 } },
    ])

    const page = await service.listForUser(USER_ID, {
      limit: 2,
      status: ['applied', 'interviewing'],
    })

    expect(db.userJob.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: USER_ID, status: { in: ['applied', 'interviewing'] } },
      }),
    )
    expect(page.counts).toEqual({
      saved: 5,
      applied: 2,
      interviewing: 0,
      offer: 0,
      rejected: 0,
      withdrawn: 0,
    })
  })

  it('exposes the application status of each job', async () => {
    db.userJob.findMany.mockResolvedValue([
      userJobRow({ users: [listEntry({ status: 'interviewing', appliedAt: NOW })] }, ids[0]),
    ])

    const { items } = await service.listForUser(USER_ID, { limit: 2 })

    expect(items[0]?.tracking).toEqual({
      status: 'interviewing',
      statusChangedAt: NOW.toISOString(),
      appliedAt: NOW.toISOString(),
    })
  })

  it('returns no cursor on the last page', async () => {
    db.userJob.findMany.mockResolvedValue(ids.slice(0, 1).map((id) => userJobRow({}, id)))

    const page = await service.listForUser(USER_ID, { limit: 2 })

    expect(page.nextCursor).toBeNull()
  })

  it('continues after the position of the cursor, even if that job left the list', async () => {
    await service.listForUser(USER_ID, {
      limit: 2,
      cursor: `${NOW.toISOString()}_${ids[1]}`,
      status: ['saved'],
    })

    const args = db.userJob.findMany.mock.calls[0]?.[0]
    expect(args).toMatchObject({
      where: {
        userId: USER_ID,
        status: { in: ['saved'] },
        OR: [{ createdAt: { lt: NOW } }, { createdAt: NOW, jobId: { lt: ids[1] } }],
      },
    })
    // Prisma's own cursor needs the row to be there: without it the page comes empty.
    expect(args).not.toHaveProperty('cursor')
    expect(args).not.toHaveProperty('skip')
  })

  it('builds the salary only when amount, currency and period exist', async () => {
    db.userJob.findMany.mockResolvedValue([
      userJobRow({ salaryMin: 8000, salaryCurrency: 'BRL', salaryPeriod: 'month' }, ids[0]),
      userJobRow({ salaryCurrency: 'BRL', salaryPeriod: 'month' }, ids[1]),
    ])

    const { items } = await service.listForUser(USER_ID, { limit: 10 })

    expect(items[0]?.salary).toEqual({ min: 8000, max: null, currency: 'BRL', period: 'month' })
    expect(items[1]?.salary).toBeNull()
  })
})

describe('getForUser', () => {
  it('throws NotFound when the user can neither list nor discover the job', async () => {
    db.job.findFirst.mockResolvedValue(null)

    await expect(service.getForUser(USER_ID, JOB_ID)).rejects.toBeInstanceOf(NotFoundError)
  })

  it('is not editable when the job came from another source or another user', async () => {
    db.job.findFirst.mockResolvedValue(
      jobRow({
        listings: [
          {
            sourceKey: 'manual',
            importedByUserId: OTHER_USER,
            url: null,
            source: { key: 'manual', name: 'Manual import' },
          },
          {
            sourceKey: 'greenhouse',
            importedByUserId: null,
            url: 'https://x',
            source: { key: 'greenhouse', name: 'Greenhouse' },
          },
        ],
      }),
    )

    const job = await service.getForUser(USER_ID, JOB_ID)

    expect(job.editable).toBe(false)
    expect(job.sources.map((s) => s.key)).toEqual(['manual', 'greenhouse'])
  })
})

describe('access rule', () => {
  it('finds jobs in the user list OR found by the user searches, scoped by user', async () => {
    await service.getForUser(USER_ID, JOB_ID)

    expect(db.job.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: JOB_ID,
          OR: [
            { users: { some: { userId: USER_ID } } },
            { searches: { some: { search: { userId: USER_ID } } } },
          ],
        },
      }),
    )
  })

  it('a discovered job (not saved) is not in the list but has foundAt', async () => {
    const found = new Date('2026-11-27T10:00:00Z')
    db.job.findFirst.mockResolvedValue(jobRow({ users: [], searches: [{ firstSeenAt: found }] }))

    const job = await service.getForUser(USER_ID, JOB_ID)

    expect(job).toMatchObject({ inList: false, addedAt: null, foundAt: found.toISOString() })
  })
})

describe('discoverForUser', () => {
  const ids = [
    '019abc12-0000-7000-8000-000000000003',
    '019abc12-0000-7000-8000-000000000002',
    '019abc12-0000-7000-8000-000000000001',
  ]
  /** Lightweight candidate rows (first query). */
  const candidate = (id: string, overrides: Record<string, unknown> = {}) => ({
    id,
    title: 'Backend Engineer',
    workMode: 'remote',
    countryCode: null,
    locationText: null,
    company: { name: 'Acme', normalizedName: 'acme' },
    listings: [{ sourceKey: 'himalayas', source: { kind: 'aggregator' } }],
    salaryMin: null,
    salaryMax: null,
    postedAt: null,
    firstSeenAt: NOW,
    skills: [] as string[],
    ...overrides,
  })
  const cursorAt = (id = '') => `${NOW.toISOString()}_${id}`
  const query = (overrides: Partial<DiscoverQuery> = {}): DiscoverQuery => ({
    limit: 2,
    sort: 'recent',
    ...overrides,
  })

  /** First call: candidates; second call: the page with every detail. */
  function mockCandidates(rows: ReturnType<typeof candidate>[]) {
    db.job.findMany
      .mockResolvedValueOnce(rows)
      .mockImplementationOnce(async ({ where }: { where: { id: { in: string[] } } }) =>
        where.id.in.map((id) => jobRow({ id, users: [] })),
      )
  }
  const candidateWhere = () =>
    (db.job.findMany.mock.calls[0]?.[0] as { where: { AND: unknown[] } } | undefined)?.where.AND

  it('lists jobs of active, not expired searches, newest first, with a cursor and the total', async () => {
    mockCandidates(ids.map((id) => candidate(id)))

    const page = await service.discoverForUser(USER_ID, query())

    expect(page.items.map((job) => job.id)).toEqual(ids.slice(0, 2))
    expect(page.items[0]?.inList).toBe(false)
    expect(page).toMatchObject({ nextCursor: cursorAt(ids[1]), total: 3 })
    expect(db.job.findMany).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ orderBy: [{ firstSeenAt: 'desc' }, { id: 'desc' }] }),
    )
    expect(candidateWhere()).toEqual([
      { searches: { some: { search: { userId: USER_ID, enabled: true } } } },
      { OR: [{ expiresAt: null }, { expiresAt: { gt: expect.any(Date) } }] },
      { dismissals: { none: { userId: USER_ID } } },
    ])
  })

  it('shows only the dismissed jobs when asked (to restore one)', async () => {
    mockCandidates([])

    await service.discoverForUser(USER_ID, query({ dismissed: true }))

    expect(candidateWhere()).toContainEqual({ dismissals: { some: { userId: USER_ID } } })
  })

  it('continues after the cursor', async () => {
    mockCandidates(ids.map((id) => candidate(id)))

    const page = await service.discoverForUser(USER_ID, query({ cursor: cursorAt(ids[1]) }))

    expect(page.items.map((job) => job.id)).toEqual([ids[2]])
    expect(page.nextCursor).toBeNull()
  })

  it('goes on from the same place when the last job of the page was dismissed', async () => {
    mockCandidates([candidate(ids[0] ?? ''), candidate(ids[2] ?? '')])

    const page = await service.discoverForUser(USER_ID, query({ cursor: cursorAt(ids[1]) }))

    expect(page.items.map((job) => job.id)).toEqual([ids[2]])
  })

  it('does the same when sorted by match', async () => {
    const rows = ids.map((id) => candidate(id))
    mockCandidates(rows)
    const first = await service.discoverForUser(USER_ID, query({ sort: 'match' }))
    expect(first.items.map((job) => job.id)).toEqual(ids.slice(0, 2))

    mockCandidates(rows.filter((row) => row.id !== ids[1]))
    const second = await service.discoverForUser(
      USER_ID,
      query({ sort: 'match', cursor: first.nextCursor ?? '' }),
    )

    expect(second.items.map((job) => job.id)).toEqual([ids[2]])
  })

  it('refuses a cursor from the other sort order', async () => {
    mockCandidates([])

    await expect(
      service.discoverForUser(USER_ID, query({ sort: 'match', cursor: cursorAt(ids[1]) })),
    ).rejects.toMatchObject({ statusCode: 400 })
  })

  it('filters by text in the title or company, ignoring accents', async () => {
    mockCandidates([
      candidate(ids[0] ?? '', { title: 'Desenvolvedor Sênior Node.js' }),
      candidate(ids[1] ?? '', { title: 'Java Developer', company: { name: 'Nubank' } }),
      candidate(ids[2] ?? '', { title: 'Designer' }),
    ])

    const senior = await service.discoverForUser(USER_ID, query({ q: 'senior node' }))
    expect(senior.items.map((job) => job.id)).toEqual([ids[0]])
    expect(senior.total).toBe(1)
  })

  it('filters by location with the same rules as the searches (source home country included)', async () => {
    mockCandidates([
      candidate(ids[0] ?? '', { countryCode: 'BR', workMode: 'onsite' }),
      candidate(ids[1] ?? '', { locationText: 'LATAM' }),
      candidate(ids[2] ?? '', {
        locationText: 'Remoto',
        listings: [{ sourceKey: 'github-issues' }],
      }),
    ])
    const brazilian = new JobsService(db as unknown as Prisma, {
      homeCountryOf: (key) => (key === 'github-issues' ? 'BR' : null),
    })

    const page = await brazilian.discoverForUser(
      USER_ID,
      query({ limit: 10, location: ['brazil'] }),
    )

    expect(page.items.map((job) => job.id)).toEqual([ids[0], ids[2]])
  })

  it('filters by technologies (all of them) and counts the technologies of the results', async () => {
    mockCandidates([
      candidate(ids[0] ?? '', { skills: ['nodejs', 'postgresql', 'aws'] }),
      candidate(ids[1] ?? '', { skills: ['nodejs', 'mongodb'] }),
      candidate(ids[2] ?? '', { skills: ['java'] }),
    ])

    const page = await service.discoverForUser(
      USER_ID,
      query({ limit: 10, skill: ['nodejs', 'postgresql'] }),
    )

    expect(page.items.map((job) => job.id)).toEqual([ids[0]])
    // Counts ignore the technology filter itself, so the menu still offers the others.
    expect(page.skillCounts).toEqual([
      { skill: 'nodejs', count: 2 },
      { skill: 'aws', count: 1 },
      { skill: 'java', count: 1 },
      { skill: 'mongodb', count: 1 },
      { skill: 'postgresql', count: 1 },
    ])
  })

  it('scores every job and puts the best fits first when asked', async () => {
    mockCandidates([
      candidate(ids[0] as string, { skills: ['php'] }),
      candidate(ids[1] as string, { skills: ['java', 'spring'] }),
      candidate(ids[2] as string, { skills: ['java'] }),
    ])
    const scoring = new JobsService(db as unknown as Prisma, {
      matchProfileOf: async () => ({
        skills: new Map([
          ['java', 'experienced'],
          ['spring', 'learning'],
        ]),
        targetSeniorities: [],
        locations: [],
        workModes: [],
        targetRoles: [],
      }),
    })

    const result = await scoring.discoverForUser(USER_ID, query({ sort: 'match', limit: 3 }))

    expect(result.items.map((job) => [job.id, job.match?.score])).toEqual([
      [ids[2], 100],
      [ids[1], 83],
      [ids[0], 0],
    ])
    expect(result.items[0]?.match?.criteria[0]).toMatchObject({ criterion: 'skills' })
  })

  it('breaks ties with the quality of the posting (salary, from the company…)', async () => {
    mockCandidates([
      candidate(ids[0] as string, { skills: ['java'] }),
      candidate(ids[1] as string, {
        skills: ['java'],
        salaryMin: 100_000,
        listings: [{ sourceKey: 'company-boards', source: { kind: 'ats' } }],
      }),
    ])
    const scoring = new JobsService(db as unknown as Prisma, {
      matchProfileOf: async () => ({
        skills: new Map([['java', 'experienced']]),
        targetSeniorities: [],
        locations: [],
        workModes: [],
        targetRoles: [],
      }),
    })

    const result = await scoring.discoverForUser(USER_ID, query({ sort: 'match' }))

    expect(result.items.map((job) => job.id)).toEqual([ids[1], ids[0]])
  })

  it('has no score while the profile is empty', async () => {
    mockCandidates([candidate(ids[0] as string, { skills: ['java'] })])

    const result = await service.discoverForUser(USER_ID, query())

    expect(result.items[0]?.match).toBeNull()
  })

  it('hides the companies the user avoids', async () => {
    mockCandidates([
      candidate(ids[0] as string, { company: { name: 'Mercor, Inc.', normalizedName: 'mercor' } }),
      candidate(ids[1] as string),
    ])
    const avoiding = new JobsService(db as unknown as Prisma, {
      blockedCompaniesOf: async () => ['mercor', 'micro1'],
    })

    const result = await avoiding.discoverForUser(USER_ID, query())

    expect(result.items.map((job) => job.id)).toEqual([ids[1]])
    expect(result.total).toBe(1)
  })

  it('applies the simple filters in the database (including "not informed")', async () => {
    mockCandidates([])
    const searchId = '019abc12-0000-7000-8000-00000000a5e1'

    await service.discoverForUser(
      USER_ID,
      query({
        searchId,
        seniority: ['mid', 'unknown'],
        workMode: ['remote'],
        source: ['himalayas'],
        foundSince: '2026-11-30T12:00:00.000Z',
      }),
    )

    expect(candidateWhere()).toEqual([
      { searches: { some: { search: { userId: USER_ID, enabled: true, id: searchId } } } },
      { OR: [{ expiresAt: null }, { expiresAt: { gt: expect.any(Date) } }] },
      { dismissals: { none: { userId: USER_ID } } },
      { OR: [{ seniority: { in: ['mid'] } }, { seniority: null }] },
      { OR: [{ workMode: { in: ['remote'] } }] },
      { listings: { some: { sourceKey: { in: ['himalayas'] } } } },
      {
        searches: {
          none: {
            search: { userId: USER_ID },
            firstSeenAt: { lt: new Date('2026-11-30T12:00:00.000Z') },
          },
        },
        users: { none: { userId: USER_ID } },
      },
    ])
  })

  it('keeps saved jobs flagged as in the list', async () => {
    db.job.findMany
      .mockResolvedValueOnce([candidate(ids[0] ?? '')])
      .mockResolvedValueOnce([jobRow({ id: ids[0] })])

    const { items } = await service.discoverForUser(USER_ID, query({ limit: 10 }))

    expect(items[0]).toMatchObject({ inList: true, addedAt: NOW.toISOString() })
  })
})

describe('retention: which jobs are disposable', () => {
  it('never removes career board jobs only for their age (only when the board drops them)', async () => {
    const cutoffs = {
      now: NOW,
      postedBefore: new Date('2026-10-26T12:00:00Z'),
      unseenBefore: new Date('2026-10-26T12:00:00Z'),
      foundBefore: new Date('2026-09-26T12:00:00Z'),
    }

    await service.countDisposable(cutoffs)

    const careerBoard = { listings: { none: { source: { kind: 'ats' } } } }
    expect(db.job.count).toHaveBeenCalledWith({
      where: {
        users: { none: {} },
        OR: [
          { lastSeenAt: { lt: cutoffs.unseenBefore } },
          { firstSeenAt: { lt: cutoffs.foundBefore }, ...careerBoard },
          { postedAt: { lt: cutoffs.postedBefore }, ...careerBoard },
          { expiresAt: { lt: NOW } },
        ],
      },
    })
  })
})

describe('reprocessDerivedFields', () => {
  it('extracts the technologies again and writes only the jobs that changed', async () => {
    db.job.findMany
      .mockResolvedValueOnce([
        { id: 'a', title: 'Backend Node.js', description: 'PostgreSQL', skills: [] },
        { id: 'b', title: 'Java Developer', description: 'Spring', skills: ['java', 'spring'] },
      ])
      .mockResolvedValueOnce([])

    const updated = await service.reprocessDerivedFields()

    expect(updated).toBe(1)
    expect(db.job.update).toHaveBeenCalledOnce()
    expect(db.job.update).toHaveBeenCalledWith({
      where: { id: 'a' },
      data: { skills: ['nodejs', 'postgresql'] },
    })
  })
})

describe('dismissForUser / restoreForUser', () => {
  it('dismisses an accessible job (idempotent) and restores it', async () => {
    await service.dismissForUser(USER_ID, JOB_ID)
    await service.restoreForUser(USER_ID, JOB_ID)

    expect(db.dismissedJob.upsert).toHaveBeenCalledWith({
      where: { userId_jobId: { userId: USER_ID, jobId: JOB_ID } },
      create: { userId: USER_ID, jobId: JOB_ID },
      update: {},
    })
    expect(db.dismissedJob.deleteMany).toHaveBeenCalledWith({
      where: { userId: USER_ID, jobId: JOB_ID },
    })
  })

  it('returns 404 for a job the user cannot see (does not reveal it exists)', async () => {
    db.job.findFirst.mockResolvedValue(null)

    await expect(service.dismissForUser(USER_ID, JOB_ID)).rejects.toBeInstanceOf(NotFoundError)
    expect(db.dismissedJob.upsert).not.toHaveBeenCalled()
  })
})

describe('saveForUser', () => {
  it('adds an accessible job to the list and starts its history', async () => {
    await service.saveForUser(USER_ID, JOB_ID)

    expect(db.userJob.create).toHaveBeenCalledWith({
      data: { userId: USER_ID, jobId: JOB_ID, origin: 'saved', status: 'saved' },
    })
    expect(db.applicationEvent.create).toHaveBeenCalledWith({
      data: { userId: USER_ID, jobId: JOB_ID, fromStatus: null, toStatus: 'saved' },
    })
  })

  it('is idempotent: a job already in the list is left as it is', async () => {
    db.userJob.findUnique.mockResolvedValue({ status: 'applied' })

    await service.saveForUser(USER_ID, JOB_ID)

    expect(db.userJob.create).not.toHaveBeenCalled()
    expect(db.applicationEvent.create).not.toHaveBeenCalled()
  })

  it('refuses jobs the user cannot see (e.g. found by another user searches)', async () => {
    db.job.findFirst.mockResolvedValue(null)

    await expect(service.saveForUser(USER_ID, JOB_ID)).rejects.toBeInstanceOf(NotFoundError)
    expect(db.userJob.create).not.toHaveBeenCalled()
  })
})

describe('updateTracking', () => {
  const updateData = () =>
    (db.userJob.update.mock.calls[0]?.[0] as { data: Record<string, unknown> } | undefined)?.data

  it('changes the status and records it in the history', async () => {
    db.userJob.findUnique.mockResolvedValue({ status: 'applied', appliedAt: NOW })

    await service.updateTracking(USER_ID, JOB_ID, { status: 'interviewing' })

    expect(updateData()).toEqual({ status: 'interviewing', statusChangedAt: expect.any(Date) })
    expect(db.applicationEvent.create).toHaveBeenCalledWith({
      data: { userId: USER_ID, jobId: JOB_ID, fromStatus: 'applied', toStatus: 'interviewing' },
    })
  })

  it('sets the applied date the first time the status becomes "applied"', async () => {
    db.userJob.findUnique.mockResolvedValue({ status: 'saved', appliedAt: null })

    await service.updateTracking(USER_ID, JOB_ID, { status: 'applied' })

    expect(updateData()).toMatchObject({ status: 'applied', appliedAt: expect.any(Date) })
  })

  it('adds a job outside the list ("Candidatei" from Descobrir) with that status', async () => {
    db.userJob.create.mockResolvedValue({ status: 'applied', appliedAt: NOW })

    await service.updateTracking(USER_ID, JOB_ID, { status: 'applied' })

    expect(db.userJob.create).toHaveBeenCalledWith({
      data: {
        userId: USER_ID,
        jobId: JOB_ID,
        origin: 'saved',
        status: 'applied',
        appliedAt: expect.any(Date),
      },
    })
    expect(db.applicationEvent.create).toHaveBeenCalledOnce() // only "entered the list"
  })

  it('saves notes without touching the status or the history', async () => {
    db.userJob.findUnique.mockResolvedValue({ status: 'applied', appliedAt: NOW })

    await service.updateTracking(USER_ID, JOB_ID, { notes: 'Entrevista técnica dia 10' })

    expect(updateData()).toEqual({ notes: 'Entrevista técnica dia 10' })
    expect(db.applicationEvent.create).not.toHaveBeenCalled()
  })

  it('clears notes and the applied date with null', async () => {
    db.userJob.findUnique.mockResolvedValue({ status: 'applied', appliedAt: NOW })

    await service.updateTracking(USER_ID, JOB_ID, { notes: null, appliedAt: null })

    expect(updateData()).toEqual({ notes: null, appliedAt: null })
  })

  it('returns 404 for a job the user cannot see', async () => {
    db.job.findFirst.mockResolvedValue(null)

    await expect(
      service.updateTracking(USER_ID, JOB_ID, { status: 'applied' }),
    ).rejects.toBeInstanceOf(NotFoundError)
  })
})

describe('updateManual', () => {
  it('updates only the provided fields', async () => {
    await service.updateManual(USER_ID, JOB_ID, { seniority: 'senior', locationText: null })

    expect(db.job.update).toHaveBeenCalledWith({
      where: { id: JOB_ID },
      data: { seniority: 'senior', locationText: null, companyId: undefined },
    })
    expect(db.company.upsert).not.toHaveBeenCalled()
    expect(db.jobListing.updateMany).not.toHaveBeenCalled()
  })

  it('switches company and syncs the manual listing url', async () => {
    await service.updateManual(USER_ID, JOB_ID, {
      companyName: 'Globex',
      applyUrl: 'https://globex.com/jobs/2',
    })

    expect(db.company.upsert).toHaveBeenCalledWith(
      expect.objectContaining({ where: { normalizedName: 'globex' } }),
    )
    expect(db.jobListing.updateMany).toHaveBeenCalledWith({
      where: { jobId: JOB_ID, sourceKey: 'manual', importedByUserId: USER_ID },
      data: { url: 'https://globex.com/jobs/2' },
    })
  })

  it('validates the salary merged with the stored values', async () => {
    db.job.findFirst.mockResolvedValue(
      jobRow({
        salaryMin: 10000,
        salaryMax: 12000,
        salaryCurrency: 'BRL',
        salaryPeriod: 'month',
      }),
    )

    await expect(
      service.updateManual(USER_ID, JOB_ID, { salaryMin: 15000 }),
    ).rejects.toBeInstanceOf(ValidationError)
    await expect(
      service.updateManual(USER_ID, JOB_ID, { salaryCurrency: null }),
    ).rejects.toBeInstanceOf(ValidationError)
    expect(db.job.update).not.toHaveBeenCalled()
  })

  it('refuses to edit jobs the user did not import', async () => {
    db.job.findFirst.mockResolvedValue(
      jobRow({
        listings: [
          {
            sourceKey: 'greenhouse',
            importedByUserId: null,
            url: null,
            source: { key: 'greenhouse', name: 'Greenhouse' },
          },
        ],
      }),
    )

    await expect(service.updateManual(USER_ID, JOB_ID, { title: 'Hacked' })).rejects.toBeInstanceOf(
      ForbiddenError,
    )
    expect(db.job.update).not.toHaveBeenCalled()
  })
})

describe('removeFromUser', () => {
  it('deletes only the user link', async () => {
    await service.removeFromUser(USER_ID, JOB_ID)

    expect(db.userJob.deleteMany).toHaveBeenCalledWith({
      where: { userId: USER_ID, jobId: JOB_ID },
    })
  })

  it('throws NotFound when the job was not in the list', async () => {
    db.userJob.deleteMany.mockResolvedValue({ count: 0 })

    await expect(service.removeFromUser(USER_ID, JOB_ID)).rejects.toBeInstanceOf(NotFoundError)
  })
})
