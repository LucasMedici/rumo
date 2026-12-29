import { type Profile, profileContactSchema, type ResumeContent } from '@rumo/contracts'
import { describe, expect, it } from 'vitest'
import { checkEditedResume } from './check.js'

const now = new Date('2026-12-29T12:00:00Z')

const profile: Profile = {
  fullName: 'Pessoa Teste',
  headline: 'Desenvolvedora Pleno',
  location: null,
  contact: profileContactSchema.parse({}),
  about: null,
  experiences: [
    {
      id: '0193a0c0-0000-7000-8000-000000000001',
      title: 'Desenvolvedora Pleno',
      company: 'Empresa',
      location: null,
      workMode: null,
      startDate: '2022-01',
      endDate: null,
      description: 'Reduzi a latência em 30%.',
      highlights: ['Criei APIs em Node.js'],
      skills: ['nodejs'],
    },
  ],
  education: [
    {
      id: '0193a0c0-0000-7000-8000-000000000002',
      institution: 'Universidade',
      degree: 'Bacharelado',
      field: null,
      startDate: '2015-01',
      endDate: '2019-12',
      description: null,
    },
  ],
  certifications: [],
  projects: [],
  languages: [],
  skills: [
    { skill: 'nodejs', level: 'experienced' },
    { skill: 'kafka', level: 'want_to_learn' },
  ],
  targetSeniorities: [],
  locations: [],
  workModes: [],
  targetRoles: [],
  blockedCompanies: [],
  updatedAt: null,
}

const job = {
  title: 'Mid-level Developer',
  company: 'Empresa',
  location: null,
  workMode: null,
  startDate: '2022-01',
  endDate: null,
  highlights: ['Built APIs in Node.js'],
}
const original: ResumeContent = {
  fullName: 'Pessoa Teste',
  headline: 'Mid-level Developer',
  location: null,
  contact: profileContactSchema.parse({}),
  summary: 'Backend developer. Cut latency by 30%.',
  experiences: [job],
  skills: ['nodejs'],
  projects: [],
  education: [
    {
      institution: 'Universidade',
      degree: "Bachelor's degree",
      field: null,
      startDate: '2015-01',
      endDate: '2019-12',
    },
  ],
  certifications: [],
  languages: [],
}
const check = (changes: Partial<ResumeContent>) =>
  checkEditedResume(profile, { ...original, ...changes }, original, { language: 'en', now })

describe('checkEditedResume', () => {
  it('has nothing to say about what was generated, removed or reworded', () => {
    expect(check({})).toEqual([])
    expect(check({ summary: null, skills: [], experiences: [], education: [] })).toEqual([])
    expect(check({ summary: 'I build Node.js APIs. Latency went down 30%.' })).toEqual([])
    expect(check({ experiences: [{ ...job, highlights: ['Designed Node.js APIs'] }] })).toEqual([])
  })

  it('points at the changed sentence only', () => {
    expect(check({ summary: 'Backend developer. Cut costs by 45%.' })).toEqual([
      { section: 'summary', text: 'Cut costs by 45%.', reason: 'number', term: '45' },
    ])
  })

  it('notices a technology the user only wants to learn', () => {
    const warnings = check({
      skills: ['nodejs', 'kafka', 'Comunicação'],
      experiences: [{ ...job, highlights: ['Streamed events with Kafka'] }],
    })
    expect(warnings.map(({ section, term }) => [section, term])).toEqual([
      ['experience', 'Kafka'],
      ['skills', 'Kafka'],
    ])
  })

  it('notices a higher seniority', () => {
    expect(check({ headline: 'Senior Developer' })[0]).toMatchObject({
      section: 'headline',
      reason: 'seniority',
      term: 'senior',
    })
    expect(check({ experiences: [{ ...job, title: 'Senior Developer' }] })[0]).toMatchObject({
      section: 'experience',
      reason: 'seniority',
    })
  })

  it('notices companies, schools, certificates and periods that are not in the profile', () => {
    const education = original.education.map((entry) => ({ ...entry, endDate: '2018-12' }))
    const warnings = check({
      experiences: [{ ...job, company: 'Outra' }],
      education,
      certifications: [{ name: 'Certificado', issuer: null, issuedAt: null, url: null }],
    })
    expect(warnings.filter(({ reason }) => reason === 'fact').map(({ term }) => term)).toEqual([
      'Outra',
      'Jan 2015 – Dec 2018',
      'Certificado',
    ])
  })
})
