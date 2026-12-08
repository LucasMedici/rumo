import { describe, expect, it } from 'vitest'
import { assessQuality, type QualityJob } from './job-quality.js'

const now = new Date('2026-12-08T12:00:00Z')
const daysAgo = (days: number) => new Date(now.getTime() - days * 24 * 60 * 60 * 1000)

const job = (changes: Partial<QualityJob> = {}): QualityJob => ({
  description: 'Build APIs.',
  locationText: 'Remote',
  countryCode: null,
  salaryMin: null,
  salaryMax: null,
  postedAt: daysAgo(10),
  sourceKinds: ['aggregator'],
  ...changes,
})

const keys = (quality: ReturnType<typeof assessQuality>) =>
  quality.signals.map((signal) => signal.key)

describe('assessQuality', () => {
  it('lists the good signals of a strong posting', () => {
    const quality = assessQuality(
      job({
        salaryMin: 120_000,
        postedAt: daysAgo(2),
        sourceKinds: ['ats'],
        description: 'Fully remote. We hire across LATAM via Deel.',
      }),
      { now },
    )
    expect(quality.signals).toEqual([
      { key: 'salary', tone: 'positive' },
      { key: 'direct', tone: 'positive' },
      { key: 'recent', tone: 'positive', days: 2 },
      { key: 'hires_abroad', tone: 'positive', term: 'LATAM' },
    ])
    expect(quality).toMatchObject({ points: 4, version: 1 })
  })

  it('puts the warnings first', () => {
    const quality = assessQuality(
      job({ postedAt: daysAgo(45), description: 'Must be authorized to work in the US.' }),
      { now },
    )
    expect(keys(quality)).toEqual(['stale', 'us_only', 'no_salary'])
    expect(quality.signals[1]).toMatchObject({ term: 'authorized to work in the US' })
    expect(quality.points).toBe(-2)
  })

  it('warns about postings without a date', () => {
    expect(keys(assessQuality(job({ postedAt: null }), { now }))).toContain('no_date')
  })

  it('says nothing about the date between a week and a month', () => {
    expect(keys(assessQuality(job({ postedAt: daysAgo(15) }), { now }))).toEqual(['no_salary'])
  })

  it('does not look at who can be hired for jobs in Brazil', () => {
    const local = job({ description: 'Vaga no Brasil, CLT. US time zones only.' })
    expect(keys(assessQuality({ ...local, countryCode: 'BR' }, { now }))).toEqual(['no_salary'])
    expect(keys(assessQuality(local, { now, homeCountry: 'BR' }))).toEqual(['no_salary'])
  })

  it('leaves the text signals out when the description is not loaded', () => {
    expect(
      keys(assessQuality(job({ description: undefined, locationText: 'LATAM' }), { now })),
    ).toEqual(['no_salary'])
  })
})
