import type { Quality } from '@rumo/contracts'
import { describe, expect, it } from 'vitest'
import { describeQualitySignal, qualityBadgeLabel, qualityBadges } from './quality'

const quality: Quality = {
  version: 1,
  points: 1,
  signals: [
    { key: 'stale', tone: 'warning', days: 45 },
    { key: 'salary', tone: 'positive' },
    { key: 'direct', tone: 'positive' },
    { key: 'hires_abroad', tone: 'positive', term: 'LATAM' },
    { key: 'recent', tone: 'positive', days: 1 },
  ],
}

describe('qualityBadges', () => {
  it('shows at most three, warnings first, without the salary (the card shows it)', () => {
    expect(qualityBadges(quality).map(qualityBadgeLabel)).toEqual([
      'Publicada há 45 dias',
      'Direto da empresa',
      'Aceita LATAM',
    ])
  })

  it('leaves neutral signals out', () => {
    expect(
      qualityBadges({ version: 1, points: 0, signals: [{ key: 'no_salary', tone: 'neutral' }] }),
    ).toEqual([])
  })
})

describe('labels', () => {
  it('names how the company hires from abroad', () => {
    expect(qualityBadgeLabel({ key: 'hires_abroad', tone: 'positive', term: 'Deel' })).toBe(
      'Contrata via Deel',
    )
    expect(qualityBadgeLabel({ key: 'recent', tone: 'positive', days: 0 })).toBe('Publicada hoje')
  })

  it('explains each signal in the detail', () => {
    expect(
      describeQualitySignal({
        key: 'us_only',
        tone: 'warning',
        term: 'authorized to work in the US',
      }),
    ).toBe(
      'A descrição pede “authorized to work in the US”: só serve para quem pode trabalhar nos EUA.',
    )
    expect(describeQualitySignal({ key: 'recent', tone: 'positive', days: 1 })).toBe(
      'Publicada ontem: menos concorrência.',
    )
  })
})
