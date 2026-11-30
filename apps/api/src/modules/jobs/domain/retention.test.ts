import { describe, expect, it } from 'vitest'
import { isTooOldToIngest, retentionCutoffs } from './retention.js'

const NOW = new Date('2026-11-29T12:00:00Z')
const policy = { maxPostingAgeDays: 30, unseenDays: 30, maxAgeDays: 60 }

describe('retentionCutoffs', () => {
  it('turns the policy into dates relative to now', () => {
    expect(retentionCutoffs(policy, NOW)).toEqual({
      now: NOW,
      postedBefore: new Date('2026-10-30T12:00:00Z'),
      unseenBefore: new Date('2026-10-30T12:00:00Z'),
      foundBefore: new Date('2026-09-30T12:00:00Z'),
    })
  })
})

describe('isTooOldToIngest', () => {
  const cutoffs = retentionCutoffs(policy, NOW)

  it('rejects postings published before the cutoff', () => {
    expect(isTooOldToIngest(new Date('2026-10-01T00:00:00Z'), cutoffs)).toBe(true)
  })

  it('accepts recent postings', () => {
    expect(isTooOldToIngest(new Date('2026-11-20T00:00:00Z'), cutoffs)).toBe(false)
  })

  it('keeps postings without a publication date', () => {
    expect(isTooOldToIngest(null, cutoffs)).toBe(false)
  })
})
