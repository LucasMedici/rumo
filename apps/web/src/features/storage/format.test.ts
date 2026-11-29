import { describe, expect, it } from 'vitest'
import { formatApproxCount, formatBytes, formatPercent, usagePercent } from './format'

describe('formatBytes', () => {
  it.each([
    [0, '0 B'],
    [512, '512 B'],
    [475_136, '464 kB'],
    [1_630_000, '1,6 MB'],
    [12 * 1024 * 1024, '12 MB'],
    [500 * 1024 * 1024, '500 MB'],
    [2.5 * 1024 ** 3, '2,5 GB'],
  ])('%d → %s', (bytes, expected) => {
    expect(formatBytes(bytes)).toBe(expected)
  })
})

describe('usagePercent / formatPercent', () => {
  it('computes and formats the share of the limit', () => {
    expect(formatPercent(usagePercent(12, 500))).toBe('2,4%')
    expect(formatPercent(usagePercent(350, 500))).toBe('70%')
  })

  it('caps at 100%', () => {
    expect(usagePercent(600, 500)).toBe(100)
  })
})

describe('formatApproxCount', () => {
  it.each([
    [830, '830'],
    [1234, 'cerca de 1,2 mil'],
    [24_960, 'cerca de 25 mil'],
  ])('%d → %s', (count, expected) => {
    expect(formatApproxCount(count)).toBe(expected)
  })
})
