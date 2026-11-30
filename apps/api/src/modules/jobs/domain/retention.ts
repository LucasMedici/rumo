import type { RetentionPolicy } from '@rumo/contracts'

const DAY_MS = 24 * 60 * 60 * 1000

export type RetentionCutoffs = {
  /** Jobs whose source expiry date is before this have expired. */
  now: Date
  /** Postings published before this are too old: not ingested, and removed if kept. */
  postedBefore: Date
  /** Jobs no source listed since this date are considered closed. */
  unseenBefore: Date
  /** Jobs found before this date have been around long enough. */
  foundBefore: Date
}

/** Turns the policy (in days) into absolute dates for `now`. */
export function retentionCutoffs(policy: RetentionPolicy, now: Date): RetentionCutoffs {
  const daysAgo = (days: number) => new Date(now.getTime() - days * DAY_MS)
  return {
    now,
    postedBefore: daysAgo(policy.maxPostingAgeDays),
    unseenBefore: daysAgo(policy.unseenDays),
    foundBefore: daysAgo(policy.maxAgeDays),
  }
}

/** A posting without a publication date is never "too old": we can't tell, so we keep it. */
export function isTooOldToIngest(postedAt: Date | null, cutoffs: RetentionCutoffs): boolean {
  return postedAt !== null && postedAt < cutoffs.postedBefore
}
