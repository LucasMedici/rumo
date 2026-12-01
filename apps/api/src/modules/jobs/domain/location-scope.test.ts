import { describe, expect, it } from 'vitest'
import { isRemoteAcceptingBrazil, type LocatableJob, locationScope } from './location-scope.js'

const job = (overrides: Partial<LocatableJob>): LocatableJob => ({
  workMode: null,
  countryCode: null,
  locationText: null,
  ...overrides,
})

describe('isRemoteAcceptingBrazil', () => {
  it.each([
    ['Worldwide', true],
    ['LATAM', true],
    ['Americas', true],
    ['Brazil', true],
    ['56 países, incluindo Brasil', true],
    [null, true],
    ['USA', false],
    ['Remote - US', false],
    ['USA timezones', false],
    ['Europe', false],
    ['EMEA', false],
    ['Germany, Netherlands', false],
  ] as const)('remote job in "%s" → %s', (locationText, expected) => {
    expect(isRemoteAcceptingBrazil(job({ workMode: 'remote', locationText }))).toBe(expected)
  })

  it('accepts a job without work mode when the location says remote', () => {
    expect(isRemoteAcceptingBrazil(job({ locationText: 'Remote (Worldwide)' }))).toBe(true)
  })

  it('rejects on-site jobs and jobs in Brazil (those are "Brasil")', () => {
    expect(isRemoteAcceptingBrazil(job({ workMode: 'onsite', locationText: 'Worldwide' }))).toBe(
      false,
    )
    expect(isRemoteAcceptingBrazil(job({ workMode: 'remote', countryCode: 'BR' }))).toBe(false)
    expect(isRemoteAcceptingBrazil(job({ locationText: 'San Francisco, CA' }))).toBe(false)
  })
})

describe('locationScope', () => {
  it('Brazil: the job is in Brazil, or the source is Brazilian and the job does not say', () => {
    expect(locationScope(job({ countryCode: 'BR', workMode: 'onsite' }))).toBe('brazil')
    expect(locationScope(job({ workMode: 'remote', locationText: 'Remoto' }), 'BR')).toBe('brazil')
  })

  it('remote abroad accepting Brazil, or somewhere else', () => {
    expect(locationScope(job({ workMode: 'remote', locationText: 'LATAM' }))).toBe(
      'remote_international',
    )
    expect(locationScope(job({ workMode: 'remote', locationText: 'USA' }))).toBeNull()
    expect(locationScope(job({ countryCode: 'US', workMode: 'onsite' }), 'BR')).toBeNull()
  })
})
