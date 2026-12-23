import {
  type ApplicationStatus,
  applicationStatuses,
  type DiscoverQuery,
  type DiscoverResponse,
  type ImportJobInput,
  type JobDetail,
  type Match,
  type MyJobsQuery,
  type MyJobsResponse,
  type Quality,
  type Seniority,
  salaryStateSchema,
  UNKNOWN,
  type UpdateJobInput,
  type UpdateTrackingInput,
  type WorkMode,
} from '@rumo/contracts'
import type { Prisma as PrismaTypes } from '../../generated/prisma/client.js'
import type { Prisma } from '../../infra/prisma.js'
import { ForbiddenError, NotFoundError, ValidationError } from '../../shared/errors.js'
import { type MatchableJob, type MatchProfile, scoreMatch } from '../scoring/match/match-score.js'
import { assessQuality, type QualityJob } from '../scoring/quality/job-quality.js'
import { cleanCompanyDisplayName, normalizeCompanyName } from './domain/company-name.js'
import { locationScope } from './domain/location-scope.js'
import { comparePositions, decodeCursor, encodeCursor } from './domain/page-cursor.js'
import type { RetentionCutoffs } from './domain/retention.js'
import { extractSkills } from './domain/skills.js'
import type { SourceJob } from './domain/source-job.js'
import { matchesText } from './domain/text-search.js'
import {
  accessibleBy,
  isEditableBy,
  jobInclude,
  MANUAL_SOURCE,
  toJobDetail,
  toJobSummary,
} from './jobs.mapper.js'

type Tx = Parameters<Parameters<Prisma['$transaction']>[0]>[0]

export class JobsService {
  constructor(
    private readonly prisma: Prisma,
    private readonly options: {
      /** A source's home country (Brazilian community boards → "BR"), for the location filter. */
      homeCountryOf?: (sourceKey: string) => string | null
      /** Companies the user never wants to see (normalized names), hidden from "Descobrir". */
      blockedCompaniesOf?: (userId: string) => Promise<string[]>
      /** The user's profile, for the Match Score of each job. */
      matchProfileOf?: (userId: string) => Promise<MatchProfile>
    } = {},
  ) {}

  /**
   * Manual import: creates the job (always a new one for now; cross-source deduplication comes
   * later), records the manual listing and adds it to the user's list, atomically.
   */
  async importManual(userId: string, input: ImportJobInput): Promise<JobDetail> {
    const jobId = await this.prisma.$transaction(async (tx) => {
      const companyId = await upsertCompany(tx, input.companyName)
      const job = await tx.job.create({
        data: { companyId, ...toCreateData(input) },
      })
      await tx.jobListing.create({
        data: {
          jobId: job.id,
          sourceKey: MANUAL_SOURCE,
          externalId: job.id,
          url: input.applyUrl ?? null,
          importedByUserId: userId,
        },
      })
      await tx.userJob.create({ data: { userId, jobId: job.id, origin: 'imported' } })
      await tx.applicationEvent.create({
        data: { userId, jobId: job.id, fromStatus: null, toStatus: 'saved' },
      })
      return job.id
    })

    return this.getForUser(userId, jobId)
  }

  /**
   * The user's list ("Minhas vagas"), most recently added first, with cursor pagination,
   * optionally only some application statuses; `counts` covers the whole list (filter chips).
   */
  async listForUser(
    userId: string,
    { limit, cursor, status }: MyJobsQuery,
  ): Promise<MyJobsResponse> {
    const [rows, groups, match] = await Promise.all([
      this.listRows(userId, { limit, cursor, status }),
      this.prisma.userJob.groupBy({ by: ['status'], where: { userId }, _count: { _all: true } }),
      this.matcherFor(userId),
    ])
    const counts = Object.fromEntries(applicationStatuses.map((value) => [value, 0])) as Record<
      ApplicationStatus,
      number
    >
    for (const group of groups) counts[group.status] = group._count._all

    const hasMore = rows.length > limit
    const page = hasMore ? rows.slice(0, limit) : rows
    const last = page.at(-1)
    return {
      items: page.map((row) => toJobSummary(row.job, match(row.job), this.qualityOf(row.job))),
      nextCursor:
        hasMore && last ? encodeCursor({ scores: [], at: last.createdAt, id: last.jobId }) : null,
      counts,
    }
  }

  private listRows(userId: string, { limit, cursor, status }: MyJobsQuery) {
    // Not Prisma's `cursor`: when that job left the list (removed, or another status), it returns
    // an empty page and the rest of the list never shows.
    const after = cursor ? decodeCursor(cursor) : null
    return this.prisma.userJob.findMany({
      where: {
        userId,
        ...(status?.length && { status: { in: status } }),
        ...(after && {
          OR: [{ createdAt: { lt: after.at } }, { createdAt: after.at, jobId: { lt: after.id } }],
        }),
      },
      orderBy: [{ createdAt: 'desc' }, { jobId: 'desc' }],
      take: limit + 1,
      include: { job: { include: jobInclude(userId) } },
    })
  }

  /**
   * "Descobrir": jobs found by the user's active saved searches, newest first, with filters.
   * Pausing a search hides its jobs (nothing is deleted); expired jobs are hidden. The simple
   * filters run in the database; text and location use the same rules as the search criteria
   * (accents, "Remote - US"…), so they run here on the candidates — fine for the volume the
   * retention keeps (a few thousand at most). Saved jobs stay in the list, flagged `inList`.
   * Every job gets its Match Score; `sort: 'match'` puts the best fits first (newest on ties).
   */
  async discoverForUser(userId: string, query: DiscoverQuery): Promise<DiscoverResponse> {
    // In parallel: each round trip to the database is slow from far away (~150 ms in dev).
    const [blockedList, match, candidates] = await Promise.all([
      this.options.blockedCompaniesOf?.(userId) ?? [],
      this.matcherFor(userId),
      this.prisma.job.findMany({
        where: discoverWhere(userId, query),
        orderBy: [{ firstSeenAt: 'desc' }, { id: 'desc' }],
        select: {
          id: true,
          title: true,
          seniority: true,
          workMode: true,
          countryCode: true,
          locationText: true,
          skills: true,
          salaryMin: true,
          salaryMax: true,
          postedAt: true,
          firstSeenAt: true,
          company: { select: { name: true, normalizedName: true } },
          listings: { select: { sourceKey: true, source: { select: { kind: true } } } },
        },
      }),
    ])

    const blocked = new Set(blockedList)
    const locations = new Set(query.location ?? [])
    const filtered = candidates.filter((job) => {
      if (blocked.has(job.company.normalizedName)) return false
      if (query.q && !matchesText(query.q, [job.title, job.company.name])) return false
      if (locations.size === 0) return true
      const scope = locationScope(job, this.homeCountryOf(job.listings))
      return scope !== null && locations.has(scope)
    })
    // Counted before the technology filter, so the menu still offers the other technologies.
    const skillCounts = countSkills(filtered)
    const wanted = query.skill ?? []
    const matching = filtered.filter((job) => wanted.every((skill) => job.skills.includes(skill)))
    const scores = new Map(matching.map((job) => [job.id, match(job)]))
    const byMatch = query.sort === 'match'
    const after = query.cursor ? decodeCursor(query.cursor) : null
    if (after && after.scores.length > 0 !== byMatch) {
      throw new ValidationError('The cursor belongs to another sort order')
    }
    // By match, ties: the better posting first (salary, recent, from the company…); then the newest.
    const positions = matching
      .map((job) => ({
        scores: byMatch ? [scores.get(job.id)?.score ?? -1, this.qualityOf(job).points] : [],
        at: job.firstSeenAt,
        id: job.id,
      }))
      .sort(comparePositions)

    // What comes after the previous page, even if its last job left the list meanwhile.
    const rest = after ? positions.filter((item) => comparePositions(item, after) > 0) : positions
    const pagePositions = rest.slice(0, query.limit)
    const pageIds = pagePositions.map(({ id }) => id)
    const last = pagePositions.at(-1)

    const rows = await this.prisma.job.findMany({
      where: { id: { in: pageIds } },
      include: jobInclude(userId),
    })
    const byId = new Map(rows.map((row) => [row.id, row]))
    return {
      items: pageIds.flatMap((id) => {
        const row = byId.get(id)
        return row ? [toJobSummary(row, scores.get(id) ?? null, this.qualityOf(row))] : []
      }),
      nextCursor: rest.length > query.limit && last ? encodeCursor(last) : null,
      total: matching.length,
      skillCounts,
    }
  }

  /** The country assumed for a job whose postings don't say (its source's home country). */
  private homeCountryOf(listings: { sourceKey: string }[]): string | null {
    for (const { sourceKey } of listings) {
      const country = this.options.homeCountryOf?.(sourceKey)
      if (country) return country
    }
    return null
  }

  async getForUser(userId: string, jobId: string): Promise<JobDetail> {
    const [job, match] = await Promise.all([
      this.findAccessible(userId, jobId),
      this.matcherFor(userId),
    ])
    return toJobDetail(job, userId, match(job), this.qualityOf(job))
  }

  /** Signals about the posting itself (the same for every user). */
  private qualityOf(
    job: Omit<QualityJob, 'sourceKinds'> & {
      listings: { sourceKey: string; source: { kind: string } }[]
    },
  ): Quality {
    return assessQuality(
      { ...job, sourceKinds: job.listings.map((listing) => listing.source.kind) },
      { homeCountry: this.homeCountryOf(job.listings) },
    )
  }

  /** Scores jobs against the user's profile (null for every job while the profile is empty). */
  private async matcherFor(
    userId: string,
  ): Promise<(job: MatchableJob & { listings: { sourceKey: string }[] }) => Match | null> {
    const profile = await this.options.matchProfileOf?.(userId)
    if (!profile) return () => null
    return (job) => scoreMatch(job, profile, this.homeCountryOf(job.listings))
  }

  /** Adds a job found by the user's searches to their list. Idempotent. */
  async saveForUser(userId: string, jobId: string): Promise<JobDetail> {
    await this.findAccessible(userId, jobId)
    await this.prisma.$transaction(async (tx) => {
      await addToList(tx, userId, jobId, 'saved')
    })
    return this.getForUser(userId, jobId)
  }

  /**
   * Updates the application: status (recorded in the history), notes, applied date. A status on
   * a job outside the list adds it ("Candidatei" from "Descobrir"). The applied date is set the
   * first time the status becomes "applied", unless given.
   */
  async updateTracking(
    userId: string,
    jobId: string,
    input: UpdateTrackingInput,
  ): Promise<JobDetail> {
    await this.findAccessible(userId, jobId)
    const now = new Date()
    await this.prisma.$transaction(async (tx) => {
      const current =
        (await tx.userJob.findUnique({ where: { userId_jobId: { userId, jobId } } })) ??
        (await addToList(tx, userId, jobId, input.status ?? 'saved'))

      const statusChanged = input.status !== undefined && input.status !== current.status
      const firstApplication = input.status === 'applied' && !current.appliedAt
      await tx.userJob.update({
        where: { userId_jobId: { userId, jobId } },
        data: {
          ...(statusChanged && { status: input.status, statusChangedAt: now }),
          ...(input.notes !== undefined && { notes: input.notes || null }),
          ...(input.appliedAt !== undefined
            ? { appliedAt: input.appliedAt ? new Date(input.appliedAt) : null }
            : firstApplication && { appliedAt: now }),
        },
      })
      if (statusChanged && input.status) {
        await tx.applicationEvent.create({
          data: { userId, jobId, fromStatus: current.status, toStatus: input.status },
        })
      }
    })
    return this.getForUser(userId, jobId)
  }

  /**
   * "Not interested": hides the job from "Descobrir", even when the searches find it again.
   * Idempotent. It doesn't protect the job from the retention (not an interaction).
   */
  async dismissForUser(userId: string, jobId: string): Promise<void> {
    await this.findAccessible(userId, jobId)
    await this.prisma.dismissedJob.upsert({
      where: { userId_jobId: { userId, jobId } },
      create: { userId, jobId },
      update: {},
    })
  }

  /** Undoes a dismissal (the job shows in "Descobrir" again). Idempotent. */
  async restoreForUser(userId: string, jobId: string): Promise<void> {
    await this.findAccessible(userId, jobId)
    await this.prisma.dismissedJob.deleteMany({ where: { userId, jobId } })
  }

  /** Edits a manually imported job. `null` clears an optional field. */
  async updateManual(userId: string, jobId: string, input: UpdateJobInput): Promise<JobDetail> {
    const job = await this.findAccessible(userId, jobId)
    if (!isEditableBy(job, userId)) {
      throw new ForbiddenError('Only jobs you imported manually can be edited')
    }

    const { companyName, ...changes } = input
    const current = job
    const salary = salaryStateSchema.safeParse({
      salaryMin: changes.salaryMin !== undefined ? changes.salaryMin : current.salaryMin,
      salaryMax: changes.salaryMax !== undefined ? changes.salaryMax : current.salaryMax,
      salaryCurrency:
        changes.salaryCurrency !== undefined ? changes.salaryCurrency : current.salaryCurrency,
      salaryPeriod:
        changes.salaryPeriod !== undefined ? changes.salaryPeriod : current.salaryPeriod,
    })
    if (!salary.success) {
      throw new ValidationError(
        'Invalid salary',
        salary.error.issues.map((issue) => ({
          path: `/${issue.path.join('/')}`,
          message: issue.message,
        })),
      )
    }

    await this.prisma.$transaction(async (tx) => {
      const companyId = companyName ? await upsertCompany(tx, companyName) : undefined
      // Prisma ignores `undefined`, so only the fields present in the input are updated.
      const skills =
        changes.title !== undefined || changes.description !== undefined
          ? extractSkills(
              changes.title ?? current.title,
              changes.description ?? current.description,
            )
          : undefined
      await tx.job.update({ where: { id: jobId }, data: { ...changes, companyId, skills } })
      if (changes.applyUrl !== undefined) {
        await tx.jobListing.updateMany({
          where: { jobId, sourceKey: MANUAL_SOURCE, importedByUserId: userId },
          data: { url: changes.applyUrl },
        })
      }
    })

    return this.getForUser(userId, jobId)
  }

  /** Removes the job from the user's list (the global job is kept for other sources/history). */
  async removeFromUser(userId: string, jobId: string): Promise<void> {
    const { count } = await this.prisma.userJob.deleteMany({ where: { userId, jobId } })
    if (count === 0) throw new NotFoundError('Job')
  }

  /**
   * Creates or updates the job behind a source posting, identified by (source, externalId).
   * The input must already be validated with `sourceJobSchema`. A posting seen again also
   * re-opens the job and refreshes `lastSeenAt`.
   */
  async upsertFromSource(
    sourceKey: string,
    externalId: string,
    input: SourceJob,
  ): Promise<{ jobId: string; outcome: 'created' | 'updated' }> {
    const now = new Date()
    const existing = await this.prisma.jobListing.findUnique({
      where: { sourceKey_externalId: { sourceKey, externalId } },
      select: { jobId: true },
    })

    if (existing) {
      await this.prisma.$transaction(async (tx) => {
        const companyId = await upsertCompany(tx, input.companyName)
        await tx.job.update({
          where: { id: existing.jobId },
          data: {
            ...toSourceJobData(input),
            companyId,
            lastSeenAt: now,
            status: 'open',
            closedAt: null,
          },
        })
        await tx.jobListing.update({
          where: { sourceKey_externalId: { sourceKey, externalId } },
          data: { url: input.sourceUrl, lastSeenAt: now },
        })
      })
      return { jobId: existing.jobId, outcome: 'updated' }
    }

    try {
      const jobId = await this.prisma.$transaction(async (tx) => {
        const companyId = await upsertCompany(tx, input.companyName)
        const job = await tx.job.create({
          data: { ...toSourceJobData(input), companyId, firstSeenAt: now, lastSeenAt: now },
        })
        await tx.jobListing.create({
          data: { jobId: job.id, sourceKey, externalId, url: input.sourceUrl },
        })
        return job.id
      })
      return { jobId, outcome: 'created' }
    } catch (error) {
      // Another run created the same posting concurrently: fall back to an update.
      if (isUniqueViolation(error)) return this.upsertFromSource(sourceKey, externalId, input)
      throw error
    }
  }

  /** The fields the search criteria look at, plus the sources each job came from. */
  async findForMatching(jobIds: string[]): Promise<
    {
      id: string
      title: string
      seniority: Seniority | null
      workMode: WorkMode | null
      countryCode: string | null
      locationText: string | null
      sourceKeys: string[]
    }[]
  > {
    if (jobIds.length === 0) return []
    const rows = await this.prisma.job.findMany({
      where: { id: { in: jobIds } },
      select: {
        id: true,
        title: true,
        seniority: true,
        workMode: true,
        countryCode: true,
        locationText: true,
        listings: { select: { sourceKey: true } },
      },
    })
    return rows.map(({ listings, ...job }) => ({
      ...job,
      sourceKeys: listings.map((listing) => listing.sourceKey),
    }))
  }

  /** The jobs behind postings already turned into jobs: externalId → jobId. */
  async findJobIdsBySource(sourceKey: string, externalIds: string[]): Promise<Map<string, string>> {
    if (externalIds.length === 0) return new Map()
    const listings = await this.prisma.jobListing.findMany({
      where: { sourceKey, externalId: { in: externalIds } },
      select: { externalId: true, jobId: true },
    })
    return new Map(listings.map((listing) => [listing.externalId, listing.jobId]))
  }

  /**
   * Marks postings (and their jobs) as still published, without touching their content.
   * Two statements for the whole batch, however many postings.
   */
  async touchManyFromSource(sourceKey: string, externalIds: string[]): Promise<void> {
    if (externalIds.length === 0) return
    const now = new Date()
    const listings = { sourceKey, externalId: { in: externalIds } }
    await this.prisma.$transaction([
      this.prisma.jobListing.updateMany({ where: listings, data: { lastSeenAt: now } }),
      this.prisma.job.updateMany({
        where: { listings: { some: listings } },
        data: { lastSeenAt: now, status: 'open', closedAt: null },
      }),
    ])
  }

  /**
   * Extracts the technologies of every job again (after the catalog changes, or for jobs stored
   * before the extraction existed). Writes only the jobs that changed.
   */
  async reprocessDerivedFields(onProgress?: (done: number) => void): Promise<number> {
    let cursor: string | undefined
    let updated = 0
    let done = 0
    for (;;) {
      const page = await this.prisma.job.findMany({
        select: { id: true, title: true, description: true, skills: true },
        orderBy: { id: 'asc' },
        take: 200,
        ...(cursor && { cursor: { id: cursor }, skip: 1 }),
      })
      if (page.length === 0) return updated
      for (const job of page) {
        const derived = derivedFields(job.title, job.description)
        if (derived.skills.join(',') !== job.skills.join(',')) {
          await this.prisma.job.update({ where: { id: job.id }, data: derived })
          updated++
        }
      }
      done += page.length
      onProgress?.(done)
      cursor = page.at(-1)?.id
    }
  }

  /** Jobs without interaction that the retention policy removes. */
  async countDisposable(cutoffs: RetentionCutoffs): Promise<number> {
    return this.prisma.job.count({ where: disposable(cutoffs) })
  }

  /**
   * Removes jobs nobody interacted with (not in any user's list) that are closed (no source
   * listed them for a while), too old, or published too long ago — plus companies left without
   * jobs. Returns the removed listings so the caller can drop their raw payloads.
   */
  async deleteDisposable(cutoffs: RetentionCutoffs): Promise<{
    jobs: number
    companies: number
    listings: { sourceKey: string; externalId: string }[]
  }> {
    const candidates = await this.prisma.job.findMany({
      where: disposable(cutoffs),
      select: { id: true, listings: { select: { sourceKey: true, externalId: true } } },
    })
    let jobs = 0
    for (const chunk of chunks(candidates, 500)) {
      // Re-checks the rule: a job saved in the meantime is kept.
      const result = await this.prisma.job.deleteMany({
        where: { id: { in: chunk.map((job) => job.id) }, ...disposable(cutoffs) },
      })
      jobs += result.count
    }
    const companies =
      jobs > 0 ? (await this.prisma.company.deleteMany({ where: { jobs: { none: {} } } })).count : 0
    return { jobs, companies, listings: candidates.flatMap((job) => job.listings) }
  }

  private async findAccessible(userId: string, jobId: string) {
    const job = await this.prisma.job.findFirst({
      where: { id: jobId, ...accessibleBy(userId) },
      include: jobInclude(userId),
    })
    if (!job) throw new NotFoundError('Job')
    return job
  }
}

/** What Rumo derives from a job's texts: the technologies it asks for. */
function derivedFields(title: string, description: string) {
  return { skills: extractSkills(title, description) }
}

/** How many jobs ask for each technology, most common first. */
function countSkills(jobs: { skills: string[] }[]): { skill: string; count: number }[] {
  const counts = new Map<string, number>()
  for (const job of jobs) {
    for (const skill of job.skills) counts.set(skill, (counts.get(skill) ?? 0) + 1)
  }
  return [...counts]
    .map(([skill, count]) => ({ skill, count }))
    .sort((a, b) => b.count - a.count || a.skill.localeCompare(b.skill))
}

/** "Descobrir" filters that the database can apply (text and location are applied in code). */
function discoverWhere(userId: string, query: DiscoverQuery): PrismaTypes.JobWhereInput {
  const and: PrismaTypes.JobWhereInput[] = [
    {
      searches: {
        some: { search: { userId, enabled: true, ...(query.searchId && { id: query.searchId }) } },
      },
    },
    { OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] }, // expired: hidden
    // Dismissed jobs are hidden, unless the user is looking for them (to restore one).
    query.dismissed ? { dismissals: { some: { userId } } } : { dismissals: { none: { userId } } },
  ]
  if (query.seniority?.length) {
    const known = query.seniority.filter((value): value is Seniority => value !== UNKNOWN)
    and.push({
      OR: [
        { seniority: { in: known } },
        ...(query.seniority.includes(UNKNOWN) ? [{ seniority: null }] : []),
      ],
    })
  }
  if (query.workMode?.length) {
    const known = query.workMode.filter((value): value is WorkMode => value !== UNKNOWN)
    and.push({
      OR: [
        { workMode: { in: known } },
        ...(query.workMode.includes(UNKNOWN) ? [{ workMode: null }] : []),
      ],
    })
  }
  if (query.source?.length) {
    and.push({ listings: { some: { sourceKey: { in: query.source } } } })
  }
  if (query.foundSince) {
    // Same rule as the "Nova" badge: first found since then, and not saved.
    const since = new Date(query.foundSince)
    and.push({
      searches: { none: { search: { userId }, firstSeenAt: { lt: since } } },
      users: { none: { userId } },
    })
  }
  return { AND: and }
}

/** Not in anyone's list, and closed, too old, published too long ago or expired. */
function disposable(cutoffs: RetentionCutoffs): PrismaTypes.JobWhereInput {
  // Company career boards list only open jobs: an old job there is still a real, open job. They
  // leave when the board stops listing them (unseen), never just for their age.
  const notOnCareerBoard = { listings: { none: { source: { kind: 'ats' as const } } } }
  return {
    users: { none: {} },
    OR: [
      { lastSeenAt: { lt: cutoffs.unseenBefore } },
      { firstSeenAt: { lt: cutoffs.foundBefore }, ...notOnCareerBoard },
      { postedAt: { lt: cutoffs.postedBefore }, ...notOnCareerBoard },
      { expiresAt: { lt: cutoffs.now } },
    ],
  }
}

function chunks<T>(items: T[], size: number): T[][] {
  const result: T[][] = []
  for (let index = 0; index < items.length; index += size) {
    result.push(items.slice(index, index + size))
  }
  return result
}

/**
 * Adds the job to the user's list (idempotent) and starts its history. Returns the list entry
 * (the existing one when it was already there).
 */
async function addToList(tx: Tx, userId: string, jobId: string, status: ApplicationStatus) {
  const existing = await tx.userJob.findUnique({ where: { userId_jobId: { userId, jobId } } })
  if (existing) return existing
  const created = await tx.userJob.create({
    data: {
      userId,
      jobId,
      origin: 'saved',
      status,
      ...(status === 'applied' && { appliedAt: new Date() }),
    },
  })
  await tx.applicationEvent.create({ data: { userId, jobId, fromStatus: null, toStatus: status } })
  return created
}

async function upsertCompany(tx: Tx, rawName: string): Promise<string> {
  const name = cleanCompanyDisplayName(rawName)
  const company = await tx.company.upsert({
    where: { normalizedName: normalizeCompanyName(name) },
    create: { name, normalizedName: normalizeCompanyName(name) },
    update: {},
    select: { id: true },
  })
  return company.id
}

/** Maps the import input to the `jobs` columns (absent optional fields become `null`). */
function toCreateData(input: ImportJobInput) {
  return {
    title: input.title,
    ...derivedFields(input.title, input.description),
    description: input.description,
    applyUrl: input.applyUrl ?? null,
    locationText: input.locationText ?? null,
    countryCode: input.countryCode ?? null,
    workMode: input.workMode ?? null,
    seniority: input.seniority ?? null,
    employmentType: input.employmentType ?? null,
    salaryMin: input.salaryMin ?? null,
    salaryMax: input.salaryMax ?? null,
    salaryCurrency: input.salaryCurrency ?? null,
    salaryPeriod: input.salaryPeriod ?? null,
  }
}

/** Maps a validated source posting to the `jobs` columns. */
function toSourceJobData(input: SourceJob) {
  return {
    title: input.title,
    description: input.description,
    applyUrl: input.applyUrl,
    locationText: input.locationText,
    countryCode: input.countryCode,
    workMode: input.workMode,
    seniority: input.seniority,
    employmentType: input.employmentType,
    salaryMin: input.salary?.min ?? null,
    salaryMax: input.salary?.max ?? null,
    salaryCurrency: input.salary?.currency ?? null,
    salaryPeriod: input.salary?.period ?? null,
    postedAt: input.postedAt,
    expiresAt: input.expiresAt ?? null,
    ...derivedFields(input.title, input.description),
  }
}

/** Prisma's unique constraint violation (P2002). */
export function isUniqueViolation(error: unknown): boolean {
  return (error as { code?: unknown } | null)?.code === 'P2002'
}
