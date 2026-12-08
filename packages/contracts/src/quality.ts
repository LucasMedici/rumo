import { z } from 'zod'

/**
 * Job Quality Score: is the posting worth the user's time? The same for everyone, independent
 * from the Match Score. Shown as signals (badges), not as a second number; `points` only breaks
 * ties when sorting by best fit.
 */
export const QUALITY_SCORE_VERSION = 1

export const qualitySignalKeys = [
  'us_only',
  'stale',
  'no_date',
  'direct',
  'recent',
  'hires_abroad',
  'salary',
  'no_salary',
] as const
export type QualitySignalKey = (typeof qualitySignalKeys)[number]

/** positive: a good sign; warning: think twice; neutral: worth knowing (detail only). */
export const qualityTones = ['positive', 'warning', 'neutral'] as const
export type QualityTone = (typeof qualityTones)[number]

export const qualitySignalSchema = z.object({
  key: z.enum(qualitySignalKeys),
  tone: z.enum(qualityTones),
  /** recent/stale: days since the job was posted. */
  days: z.number().int().nonnegative().optional(),
  /** hires_abroad: "LATAM", "Deel"…; us_only: the phrase found in the description. */
  term: z.string().optional(),
})
export type QualitySignal = z.infer<typeof qualitySignalSchema>

export const qualitySchema = z.object({
  version: z.number().int().positive(),
  /** Good signals minus warnings (ties only). */
  points: z.number().int(),
  /** Warnings first, then the good signals, then the neutral ones. */
  signals: z.array(qualitySignalSchema),
})
export type Quality = z.infer<typeof qualitySchema>
