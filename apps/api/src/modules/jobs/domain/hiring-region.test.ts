import { describe, expect, it } from 'vitest'
import { hiresAbroad, isUsOnly, usOnlyRequirement } from './hiring-region.js'

describe('usOnlyRequirement', () => {
  it.each([
    [
      'Candidates must be legally authorized to work in the United States.',
      'legally authorized to work in the United States',
    ],
    [
      'You must be authorized to work in the U.S. without sponsorship',
      'authorized to work in the U.S.',
    ],
    ['US citizenship required due to government contracts', 'US citizenship required'],
    ['Must be a U.S. citizen', 'must be a U.S. citizen'],
    ['Must reside in the US', 'Must reside in the US'],
    ['This role is open to US-based candidates only', 'US-based candidates only'],
    ['Working hours: US time zones only', 'US time zones only'],
    ['Active TS/SCI clearance', 'TS/SCI clearance'],
  ])('finds "%s"', (text, phrase) => {
    expect(usOnlyRequirement(text)?.toLowerCase()).toBe(phrase.toLowerCase())
  })

  it('ignores jobs that only mention the US', () => {
    expect(usOnlyRequirement('We are a US company with customers in 30 countries.')).toBeNull()
    expect(usOnlyRequirement('You will work with US time zones (4h overlap).')).toBeNull()
  })
})

describe('hiresAbroad', () => {
  it.each([
    ['We hire across LATAM', 'LATAM'],
    ['Remote (Latin America)', 'LATAM'],
    ['Open to candidates in Brazil', 'Brasil'],
    ['Fully remote, worldwide', 'qualquer lugar'],
    ['You will be hired through Deel', 'Deel'],
    ['This is an independent contractor position', 'contractor'],
  ])('finds "%s"', (text, label) => {
    expect(hiresAbroad(text)).toBe(label)
  })

  it('does not take a "government contractor" as hiring from abroad', () => {
    expect(hiresAbroad('We are a government contractor in Virginia.')).toBeNull()
  })
})

describe('isUsOnly', () => {
  it('is a US restriction with no sign of hiring abroad', () => {
    expect(isUsOnly('Must be authorized to work in the US.')).toBe(true)
    expect(
      isUsOnly(
        'US candidates must be authorized to work in the US; we also hire in LATAM via Deel.',
      ),
    ).toBe(false)
    expect(isUsOnly('Build APIs.')).toBe(false)
  })
})
