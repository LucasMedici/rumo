import { pageCursorSchema } from '@rumo/contracts'
import { describe, expect, it } from 'vitest'
import { comparePositions, decodeCursor, encodeCursor, type PagePosition } from './page-cursor.js'

const position = (overrides: Partial<PagePosition> = {}): PagePosition => ({
  scores: [],
  at: new Date('2026-12-01T10:00:00.123Z'),
  id: '019abc12-0000-7000-8000-000000000002',
  ...overrides,
})

describe('cursor', () => {
  it.each([[[]], [[87, -2]], [[-1, 0]], [[72.5, 1]]])('survives the round trip (%j)', (scores) => {
    const cursor = encodeCursor(position({ scores }))

    expect(pageCursorSchema.safeParse(cursor).success).toBe(true)
    expect(decodeCursor(cursor)).toEqual(position({ scores }))
  })

  it.each([
    'not-a-cursor',
    '019abc12-0000-7000-8000-000000000002',
    '2026-99-99T10:00:00.123Z_019abc12-0000-7000-8000-000000000002',
    '87_2026-12-01T10:00:00.123Z_019abc12-0000-7000-8000-000000000002',
  ])('is refused by the contract: %s', (cursor) => {
    expect(pageCursorSchema.safeParse(cursor).success).toBe(false)
  })
})

describe('comparePositions', () => {
  it('sorts by scores, then newest, then id', () => {
    const best = position({ scores: [90, 0] })
    const betterPosting = position({ scores: [80, 2] })
    const newest = position({ scores: [80, 1], at: new Date('2026-12-02T00:00:00.000Z') })
    const higherId = position({ scores: [80, 1], id: '019abc12-0000-7000-8000-000000000003' })
    const last = position({ scores: [80, 1] })

    const sorted = [last, newest, best, higherId, betterPosting].sort(comparePositions)

    expect(sorted).toEqual([best, betterPosting, newest, higherId, last])
    expect(comparePositions(last, { ...last })).toBe(0)
  })
})
