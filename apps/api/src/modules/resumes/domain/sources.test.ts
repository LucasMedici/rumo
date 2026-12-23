import { type Experience, type Profile, profileContactSchema } from '@rumo/contracts'
import { describe, expect, it } from 'vitest'
import { yearsOfExperience } from './sources.js'

const NOW = new Date('2026-12-22T12:00:00Z')

let next = 0
function job(startDate: string, endDate: string | null): Experience {
  next++
  return {
    id: `0193a0c0-0000-7000-8000-${String(next).padStart(12, '0')}`,
    title: 'Dev',
    company: `Empresa ${next}`,
    location: null,
    workMode: null,
    startDate,
    endDate,
    description: null,
    highlights: [],
    skills: [],
  }
}

function profileWith(experiences: Experience[]): Profile {
  return {
    fullName: null,
    headline: null,
    location: null,
    contact: profileContactSchema.parse({}),
    about: null,
    experiences,
    education: [],
    certifications: [],
    projects: [],
    languages: [],
    skills: [],
    targetSeniorities: [],
    locations: [],
    workModes: [],
    targetRoles: [],
    blockedCompanies: [],
    updatedAt: null,
  }
}

describe('yearsOfExperience', () => {
  it('leaves the gaps between jobs out', () => {
    // 6 months in 2014 + January to November 2026 = 17 months, not 12 years.
    const profile = profileWith([job('2014-01', '2014-06'), job('2026-01', null)])
    expect(yearsOfExperience(profile, NOW)).toBe(1)
  })

  it('counts overlapping jobs once', () => {
    // Two jobs at the same time during 2020: 2018-01..2021-12 = 4 years.
    const profile = profileWith([job('2018-01', '2020-12'), job('2020-01', '2021-12')])
    expect(yearsOfExperience(profile, NOW)).toBe(4)
  })

  it('adds back-to-back jobs and counts a current job up to this month', () => {
    // 2019-02..2021-01 (24 months) + 2021-02..2026-11 (70 months) = 94 months.
    const profile = profileWith([job('2019-02', '2021-01'), job('2021-02', null)])
    expect(yearsOfExperience(profile, NOW)).toBe(7)
  })

  it('is null without experiences and zero for a job that just started', () => {
    expect(yearsOfExperience(profileWith([]), NOW)).toBeNull()
    expect(yearsOfExperience(profileWith([job('2026-12', null)]), NOW)).toBe(0)
  })
})
