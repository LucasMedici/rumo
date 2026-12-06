import {
  MATCH_SCORE_VERSION,
  type Match,
  type MatchCriterion,
  type MatchCriterionResult,
  type MatchLevel,
  type MatchOutcome,
  type SearchLocation,
  type Seniority,
  type SkillLevel,
  type WorkMode,
} from '@rumo/contracts'
import { type LocatableJob, locationScope } from '../../jobs/domain/location-scope.js'
import { hasTerm, words } from '../../jobs/domain/words.js'

/** What the score compares the jobs with (the user's profile). */
export type MatchProfile = {
  skills: ReadonlyMap<string, SkillLevel>
  targetSeniorities: readonly Seniority[]
  locations: readonly SearchLocation[]
  workModes: readonly WorkMode[]
  targetRoles: readonly string[]
}

export type MatchableJob = LocatableJob & {
  title: string
  seniority: Seniority | null
  /** Most relevant first (title, then the most mentioned). */
  skills: readonly string[]
}

/**
 * Weights of version 1 (`MATCH_SCORE_VERSION`). A criterion the profile doesn't fill in is left
 * out and the others share its weight, so the score always goes up to 100.
 */
export const MATCH_WEIGHTS: Record<MatchCriterion, number> = {
  skills: 50,
  seniority: 25,
  role: 10,
  location: 10,
  workMode: 5,
}

/** How much a technology counts by how well the user knows it (not in the profile: 0). */
const SKILL_CREDIT: Record<SkillLevel, number> = {
  experienced: 1,
  learning: 0.6,
  want_to_learn: 0.3,
}
/** Only the job's main technologies count: long lists end with "nice to have" mentions. */
export const MAIN_SKILLS = 10
/** The job doesn't say (seniority, location, work mode): half the points. */
const UNKNOWN_CREDIT = 0.5

/** Seniority ladder for individual contributors; "manager" is another track. */
const LADDER: Partial<Record<Seniority, number>> = {
  intern: 0,
  junior: 1,
  mid: 2,
  senior: 3,
  staff: 4,
  lead: 4,
  principal: 5,
}

type Rating<C extends MatchCriterion> = Omit<
  Extract<MatchCriterionResult, { criterion: C }>,
  'points' | 'maxPoints' | 'outcome'
> & { value: number | null; unknown?: boolean }

/**
 * Candidate Match Score of a job for a profile: 0–100 plus the reasons, one per criterion.
 * null when the profile is empty (nothing to compare with). `homeCountry` is the country of the
 * job's source for postings that don't say (Brazilian community boards).
 */
export function scoreMatch(
  job: MatchableJob,
  profile: MatchProfile,
  homeCountry: string | null = null,
): Match | null {
  const ratings = [
    rateSkills(job, profile),
    rateSeniority(job, profile),
    rateRole(job, profile),
    rateLocation(job, profile, homeCountry),
    rateWorkMode(job, profile),
  ]
  const applicable = ratings.filter((rating) => rating.value !== null)
  if (applicable.length === 0) return null

  const maxPoints = shareHundred(applicable.map((rating) => MATCH_WEIGHTS[rating.criterion]))
  let next = 0
  const criteria = ratings.map(({ value, unknown, ...detail }): MatchCriterionResult => {
    if (value === null) return { ...detail, outcome: 'not_set', points: 0, maxPoints: 0 }
    const max = maxPoints[next++] ?? 0
    return {
      ...detail,
      outcome: outcomeOf(value, unknown),
      points: Math.min(max, Math.round(value * max)),
      maxPoints: max,
    } as MatchCriterionResult
  })

  const score = criteria.reduce((total, criterion) => total + criterion.points, 0)
  return { score, level: levelOf(score), version: MATCH_SCORE_VERSION, criteria }
}

/**
 * High bar on purpose: the saved searches already filter seniority, location and work mode, so
 * most jobs found score well; "high" (lime in the UI) should stand out.
 */
export function levelOf(score: number): MatchLevel {
  if (score >= 85) return 'high'
  if (score >= 65) return 'medium'
  return 'low'
}

function outcomeOf(value: number, unknown = false): MatchOutcome {
  if (unknown) return 'unknown'
  if (value >= 0.75) return 'match'
  if (value >= 0.35) return 'partial'
  return 'miss'
}

/** Splits 100 points in proportion to the weights, in whole numbers that add up to 100. */
function shareHundred(weights: number[]): number[] {
  const total = weights.reduce((sum, weight) => sum + weight, 0)
  const exact = weights.map((weight) => (weight / total) * 100)
  const shares = exact.map(Math.floor)
  let left = 100 - shares.reduce((sum, share) => sum + share, 0)
  const byRemainder = exact
    .map((value, index) => ({ index, remainder: value - Math.floor(value) }))
    .sort((a, b) => b.remainder - a.remainder)
  for (const { index } of byRemainder) {
    if (left-- <= 0) break
    shares[index] = (shares[index] ?? 0) + 1
  }
  return shares
}

/**
 * Coverage of the job's main technologies, the first ones weighing more (1, 0.75, 0.6, 0.5…).
 * A job that names no technology we know counts half, like any missing information (short
 * descriptions are common in real tech jobs).
 */
function rateSkills(job: MatchableJob, profile: MatchProfile): Rating<'skills'> {
  const main = job.skills.slice(0, MAIN_SKILLS)
  const split = {
    experienced: [] as string[],
    learning: [] as string[],
    wantToLearn: [] as string[],
  }
  const missing: string[] = []
  let earned = 0
  let possible = 0
  main.forEach((skill, index) => {
    const weight = 1 / (1 + index / 3)
    const level = profile.skills.get(skill)
    possible += weight
    if (level) earned += weight * SKILL_CREDIT[level]
    if (level === 'experienced') split.experienced.push(skill)
    else if (level === 'learning') split.learning.push(skill)
    else if (level === 'want_to_learn') split.wantToLearn.push(skill)
    else missing.push(skill)
  })
  return {
    criterion: 'skills',
    value: profile.skills.size === 0 ? null : possible === 0 ? UNKNOWN_CREDIT : earned / possible,
    unknown: profile.skills.size > 0 && possible === 0,
    ...split,
    missing,
  }
}

/** Same level: all the points; one level away: half; further: none. */
function rateSeniority(job: MatchableJob, profile: MatchProfile): Rating<'seniority'> {
  const wanted = [...profile.targetSeniorities]
  const rating = { criterion: 'seniority' as const, job: job.seniority, wanted }
  if (wanted.length === 0) return { ...rating, value: null }
  if (!job.seniority) return { ...rating, value: UNKNOWN_CREDIT, unknown: true }
  if (wanted.includes(job.seniority)) return { ...rating, value: 1 }

  const step = LADDER[job.seniority]
  const distances = wanted.flatMap((level) => {
    const other = LADDER[level]
    return step === undefined || other === undefined ? [] : [Math.abs(step - other)]
  })
  return { ...rating, value: Math.min(...distances) === 1 ? 0.5 : 0 }
}

/** The title has one of the roles of interest (whole words, like the search criteria). */
function rateRole(job: MatchableJob, profile: MatchProfile): Rating<'role'> {
  if (profile.targetRoles.length === 0) return { criterion: 'role', matched: null, value: null }
  const title = words(job.title)
  const matched = profile.targetRoles.find((role) => hasTerm(title, words(role))) ?? null
  return { criterion: 'role', matched, value: matched ? 1 : 0 }
}

function rateLocation(
  job: MatchableJob,
  profile: MatchProfile,
  homeCountry: string | null,
): Rating<'location'> {
  const scope = locationScope(job, homeCountry)
  const rating = { criterion: 'location' as const, job: scope }
  if (profile.locations.length === 0) return { ...rating, value: null }
  if (scope && profile.locations.includes(scope)) return { ...rating, value: 1 }
  const saysNothing = !job.countryCode && !job.locationText?.trim() && !job.workMode && !homeCountry
  return saysNothing ? { ...rating, value: UNKNOWN_CREDIT, unknown: true } : { ...rating, value: 0 }
}

function rateWorkMode(job: MatchableJob, profile: MatchProfile): Rating<'workMode'> {
  const rating = { criterion: 'workMode' as const, job: job.workMode }
  if (profile.workModes.length === 0) return { ...rating, value: null }
  if (!job.workMode) return { ...rating, value: UNKNOWN_CREDIT, unknown: true }
  return { ...rating, value: profile.workModes.includes(job.workMode) ? 1 : 0 }
}
