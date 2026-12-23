import type { Experience, Profile } from '@rumo/contracts'

/** Bullet marks at the start of a line ("- ", "• ", "* "). */
const BULLET = /^\s*(?:[-•*·▪–]\s+)/

/**
 * The items of an experience the AI may rewrite, by index: its highlights, then the sentences
 * of its description (many profiles only have a paragraph). The same list is sent to the AI and
 * used to check its answer, so an index always points to the same text.
 */
export function experienceSources(experience: Experience): string[] {
  const sentences = (experience.description ?? '')
    .split(/\n+|(?<=[.!?;])\s+/)
    .map((line) => line.replace(BULLET, '').trim())
    .filter((line) => line.length >= 3)
  return [...experience.highlights, ...sentences]
}

/** Most recent first: current jobs, then by end date, then by start date. */
export function sortExperiences<T extends { startDate: string; endDate: string | null }>(
  experiences: T[],
): T[] {
  return [...experiences].sort(
    (a, b) =>
      (b.endDate ?? '9999-99').localeCompare(a.endDate ?? '9999-99') ||
      b.startDate.localeCompare(a.startDate),
  )
}

/** Months since year 0 ("2024-03" → 2024 × 12 + 2). */
function monthIndex(yearMonth: string): number {
  const [year, month] = yearMonth.split('-').map(Number) as [number, number]
  return year * 12 + month - 1
}

/**
 * Whole years actually worked (null without experiences): the experiences' periods, with
 * overlaps counted once and the gaps between jobs left out. An ended job counts its last month;
 * a current one counts up to the start of this month.
 */
export function yearsOfExperience(profile: Profile, now: Date): number | null {
  if (profile.experiences.length === 0) return null
  const thisMonth = now.getUTCFullYear() * 12 + now.getUTCMonth()
  const periods = profile.experiences
    .map((entry) => ({
      start: monthIndex(entry.startDate),
      end: entry.endDate ? monthIndex(entry.endDate) + 1 : thisMonth,
    }))
    .filter((period) => period.end > period.start)
    .sort((a, b) => a.start - b.start)

  let months = 0
  let current: { start: number; end: number } | null = null
  for (const period of periods) {
    if (current && period.start <= current.end) {
      current.end = Math.max(current.end, period.end)
      continue
    }
    if (current) months += current.end - current.start
    current = { ...period }
  }
  if (current) months += current.end - current.start
  return Math.floor(months / 12)
}
