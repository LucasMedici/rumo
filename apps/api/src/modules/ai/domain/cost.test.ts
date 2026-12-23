import { describe, expect, it } from 'vitest'
import { costOf } from './cost.js'

describe('costOf', () => {
  it('prices input and output tokens per million', () => {
    // 6,000 in × $0.10 + 2,500 out × $0.50 = $0.0006 + $0.00125
    expect(
      costOf({ inputTokens: 6_000, outputTokens: 2_500 }, { inputPrice: 0.1, outputPrice: 0.5 }),
    ).toBeCloseTo(0.00185, 8)
  })

  it('is unknown without both prices', () => {
    const usage = { inputTokens: 1_000, outputTokens: 1_000 }
    expect(costOf(usage, { inputPrice: null, outputPrice: 0.5 })).toBeNull()
    expect(costOf(usage, { inputPrice: 0.1, outputPrice: null })).toBeNull()
  })

  it('is zero for free models', () => {
    expect(
      costOf({ inputTokens: 1_000, outputTokens: 1_000 }, { inputPrice: 0, outputPrice: 0 }),
    ).toBe(0)
  })
})
