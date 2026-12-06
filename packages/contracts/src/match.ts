import { z } from 'zod'
import { searchLocations, senioritySchema, workModeSchema } from './job-enums.ts'

/**
 * Candidate Match Score: how well a job fits the user's profile (0–100), with the reasons.
 * Independent from the Job Quality Score (how good the posting itself is).
 */
export const MATCH_SCORE_VERSION = 1

export const matchCriteria = ['skills', 'seniority', 'role', 'location', 'workMode'] as const
export type MatchCriterion = (typeof matchCriteria)[number]

/**
 * match/partial/miss: how the job compares; unknown: the job doesn't say (counts half);
 * not_set: the profile doesn't say (the criterion is left out and its weight goes to the others).
 */
export const matchOutcomes = ['match', 'partial', 'miss', 'unknown', 'not_set'] as const
export const matchOutcomeSchema = z.enum(matchOutcomes)
export type MatchOutcome = z.infer<typeof matchOutcomeSchema>

export const matchLevels = ['high', 'medium', 'low'] as const
export const matchLevelSchema = z.enum(matchLevels)
export type MatchLevel = z.infer<typeof matchLevelSchema>

const base = {
  outcome: matchOutcomeSchema,
  /** Points earned and the most this criterion could give (they add up to the score / 100). */
  points: z.number().int().nonnegative(),
  maxPoints: z.number().int().nonnegative(),
}

export const matchCriterionResultSchema = z.discriminatedUnion('criterion', [
  z.object({
    criterion: z.literal('skills'),
    ...base,
    /** The job's main technologies (the ones that count), split by what the user knows. */
    experienced: z.array(z.string()),
    learning: z.array(z.string()),
    wantToLearn: z.array(z.string()),
    missing: z.array(z.string()),
  }),
  z.object({
    criterion: z.literal('seniority'),
    ...base,
    job: senioritySchema.nullable(),
    wanted: z.array(senioritySchema),
  }),
  z.object({
    criterion: z.literal('role'),
    ...base,
    /** The role of interest found in the title, if any. */
    matched: z.string().nullable(),
  }),
  z.object({
    criterion: z.literal('location'),
    ...base,
    job: z.enum(searchLocations).nullable(),
  }),
  z.object({
    criterion: z.literal('workMode'),
    ...base,
    job: workModeSchema.nullable(),
  }),
])
export type MatchCriterionResult = z.infer<typeof matchCriterionResultSchema>

export const matchSchema = z.object({
  score: z.number().int().min(0).max(100),
  level: matchLevelSchema,
  version: z.number().int().positive(),
  criteria: z.array(matchCriterionResultSchema),
})
export type Match = z.infer<typeof matchSchema>

export const discoverSorts = ['recent', 'match'] as const
export const discoverSortSchema = z.enum(discoverSorts)
export type DiscoverSort = z.infer<typeof discoverSortSchema>
