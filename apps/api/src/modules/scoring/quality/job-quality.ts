import { QUALITY_SCORE_VERSION, type Quality, type QualitySignal } from '@rumo/contracts'
import { hiresAbroad, usOnlyRequirement } from '../../jobs/domain/hiring-region.js'

export type QualityJob = {
  /** Without it (lists that don't load descriptions) the text signals are left out. */
  description?: string | null
  locationText: string | null
  countryCode: string | null
  salaryMin: number | null
  salaryMax: number | null
  postedAt: Date | null
  /** Kinds of the sources the job came from ("ats" = the company's career site). */
  sourceKinds: readonly string[]
}

/** Posted at most this long ago: less competition (the video's "data recente"). */
export const RECENT_DAYS = 7
/** Posted longer ago and still listed: possibly a ghost job. */
export const STALE_DAYS = 30

const DAY_MS = 24 * 60 * 60 * 1000
const TONE_ORDER = { warning: 0, positive: 1, neutral: 2 } as const
const POINTS = { positive: 1, warning: -1, neutral: 0 } as const

/**
 * Job Quality Score v1: signals about the posting itself, the same for every user. `homeCountry`
 * is the source's country for postings that don't say (Brazilian community boards).
 */
export function assessQuality(
  job: QualityJob,
  { now = new Date(), homeCountry = null }: { now?: Date; homeCountry?: string | null } = {},
): Quality {
  const signals: QualitySignal[] = []

  if (job.salaryMin != null || job.salaryMax != null)
    signals.push({ key: 'salary', tone: 'positive' })
  else signals.push({ key: 'no_salary', tone: 'neutral' })

  if (job.sourceKinds.includes('ats')) signals.push({ key: 'direct', tone: 'positive' })

  if (!job.postedAt) {
    signals.push({ key: 'no_date', tone: 'warning' })
  } else {
    const days = Math.max(0, Math.floor((now.getTime() - job.postedAt.getTime()) / DAY_MS))
    if (days <= RECENT_DAYS) signals.push({ key: 'recent', tone: 'positive', days })
    else if (days > STALE_DAYS) signals.push({ key: 'stale', tone: 'warning', days })
  }

  // Who can be hired only matters for jobs outside Brazil.
  const inBrazil = (job.countryCode ?? homeCountry) === 'BR'
  if (!inBrazil && job.description != null) {
    const text = `${job.locationText ?? ''}\n${job.description}`
    const abroad = hiresAbroad(text)
    const usOnly = abroad ? null : usOnlyRequirement(text)
    if (abroad) signals.push({ key: 'hires_abroad', tone: 'positive', term: abroad })
    if (usOnly) signals.push({ key: 'us_only', tone: 'warning', term: usOnly })
  }

  signals.sort((a, b) => TONE_ORDER[a.tone] - TONE_ORDER[b.tone])
  const points = signals.reduce((total, signal) => total + POINTS[signal.tone], 0)
  return { version: QUALITY_SCORE_VERSION, points, signals }
}
