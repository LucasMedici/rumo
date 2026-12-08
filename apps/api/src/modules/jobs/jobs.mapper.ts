import type { JobDetail, JobSummary, Match, Quality } from '@rumo/contracts'
import type { Prisma as PrismaTypes } from '../../generated/prisma/client.js'

export const MANUAL_SOURCE = 'manual'

/**
 * What to load for a job as seen by one user: company, sources (attribution), the user's list
 * entry (if any) and when the user's saved searches first found it (if ever).
 */
export function jobInclude(userId: string) {
  return {
    company: true,
    listings: { include: { source: true }, orderBy: { firstSeenAt: 'asc' } },
    users: {
      where: { userId },
      select: {
        createdAt: true,
        status: true,
        statusChangedAt: true,
        appliedAt: true,
        notes: true,
        events: {
          orderBy: { createdAt: 'asc' },
          select: { id: true, fromStatus: true, toStatus: true, createdAt: true },
        },
      },
    },
    dismissals: { where: { userId }, select: { createdAt: true }, take: 1 },
    searches: {
      where: { search: { userId } },
      select: { firstSeenAt: true },
      orderBy: { firstSeenAt: 'asc' },
      take: 1,
    },
  } satisfies PrismaTypes.JobInclude
}

export type JobRow = PrismaTypes.JobGetPayload<{ include: ReturnType<typeof jobInclude> }>

/** Jobs a user can see: in their list, or found by one of their saved searches. */
export function accessibleBy(userId: string) {
  return {
    OR: [{ users: { some: { userId } } }, { searches: { some: { search: { userId } } } }],
  } satisfies PrismaTypes.JobWhereInput
}

/**
 * `match` (the user's Match Score) and `quality` (signals about the posting) are computed by the
 * caller, who has the profile and the sources' home countries.
 */
export function toJobSummary(job: JobRow, match: Match | null, quality: Quality): JobSummary {
  const listEntry = job.users[0]
  return {
    id: job.id,
    title: job.title,
    company: { id: job.company.id, name: job.company.name },
    locationText: job.locationText,
    countryCode: job.countryCode,
    workMode: job.workMode,
    seniority: job.seniority,
    employmentType: job.employmentType,
    salary:
      job.salaryCurrency && job.salaryPeriod && (job.salaryMin != null || job.salaryMax != null)
        ? {
            min: job.salaryMin,
            max: job.salaryMax,
            currency: job.salaryCurrency,
            period: job.salaryPeriod,
          }
        : null,
    status: job.status,
    inList: Boolean(listEntry),
    addedAt: listEntry?.createdAt.toISOString() ?? null,
    foundAt: job.searches[0]?.firstSeenAt.toISOString() ?? null,
    dismissed: job.dismissals.length > 0,
    skills: job.skills,
    tracking: listEntry
      ? {
          status: listEntry.status,
          statusChangedAt: listEntry.statusChangedAt.toISOString(),
          appliedAt: listEntry.appliedAt?.toISOString() ?? null,
        }
      : null,
    sources: job.listings.map((listing) => ({
      key: listing.source.key,
      name: listing.source.name,
      url: listing.url,
    })),
    match,
    quality,
  }
}

export function toJobDetail(
  job: JobRow,
  userId: string,
  match: Match | null,
  quality: Quality,
): JobDetail {
  return {
    ...toJobSummary(job, match, quality),
    description: job.description,
    applyUrl: job.applyUrl,
    postedAt: job.postedAt?.toISOString() ?? null,
    firstSeenAt: job.firstSeenAt.toISOString(),
    editable: isEditableBy(job, userId),
    notes: job.users[0]?.notes ?? null,
    history: (job.users[0]?.events ?? []).map((event) => ({
      id: event.id,
      fromStatus: event.fromStatus,
      toStatus: event.toStatus,
      createdAt: event.createdAt.toISOString(),
    })),
  }
}

/** Only jobs the user imported manually can be edited (sourced jobs are owned by their source). */
export function isEditableBy(job: Pick<JobRow, 'listings'>, userId: string): boolean {
  return job.listings.some(
    (listing) => listing.sourceKey === MANUAL_SOURCE && listing.importedByUserId === userId,
  )
}
