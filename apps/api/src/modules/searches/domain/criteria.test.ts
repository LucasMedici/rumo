import { searchCriteriaSchema } from '@rumo/contracts'
import { describe, expect, it } from 'vitest'
import {
  compileCriteria,
  hasTerm,
  isRemoteAcceptingBrazil,
  type MatchableJob,
  matchesCriteria,
  words,
} from './criteria.js'

const job = (overrides: Partial<MatchableJob>): MatchableJob => ({
  title: 'Backend Developer',
  seniority: null,
  workMode: null,
  countryCode: null,
  locationText: null,
  ...overrides,
})
const criteria = (input: Partial<Parameters<typeof searchCriteriaSchema.parse>[0]>) =>
  compileCriteria(searchCriteriaSchema.parse(input))
const titleHas = (title: string, term: string) => hasTerm(words(title), words(term))

describe('words', () => {
  it('drops accents, case and gender endings', () => {
    expect(words('Engenheiro(a) de Software Sênior')).toEqual([
      'engenheiro',
      'de',
      'software',
      'senior',
    ])
    expect(words('Engenheiro (a) de Software')).toEqual(['engenheiro', 'de', 'software'])
    expect(words('Pessoa Desenvolvedora Backend')).toEqual(['pessoa', 'desenvolvedor', 'backend'])
  })

  it('keeps c# and c++ as words', () => {
    expect(words('Dev C# / C++ Pleno')).toEqual(['dev', 'c#', 'c++', 'pleno'])
  })
})

describe('hasTerm (titles from real postings)', () => {
  it.each([
    ['Back-end developer Node.js Pleno/Sênior', 'node'],
    ['Back-end developer Node.js Pleno/Sênior', 'node.js'],
    ['Senior Backend Engineer (Node.js / TypeScript)', 'nodejs'],
    ['Micro Services Engineer Node Js with Typescript', 'node.js'],
    ['Desenvolvedor(a) Backend Pleno', 'back-end'],
    ['Back-end Developer JR', 'backend'],
    ['Senior Back End Engineer', 'back-end'],
    ['Pessoa Engenheira de Software Sênior', 'engenheiro de software'],
    ['Engenheiro (a) de Software', 'engenheiro de software'],
    ['AI Engineer – Forward Deployed Engineering (AI FDE)', 'fde'],
    ['Forward Deployed Engineer - LATAM', 'forward deployed'],
    ['Forward-Deployed Software Engineer', 'forward deployed'],
    ['[Genai] Sênior AI Engineer', 'ai engineer'],
    ['Desenvolvedor Java Pleno', 'java'],
  ])('"%s" has "%s"', (title, term) => {
    expect(titleHas(title, term)).toBe(true)
  })

  it.each([
    ['Senior JavaScript Developer', 'java'],
    ['Google Cloud Engineer', 'go'],
    ['Applied AI, Research Engineer', 'applied ai engineer'],
    ['Frontend Developer', 'backend'],
  ])('"%s" does not have "%s"', (title, term) => {
    expect(titleHas(title, term)).toBe(false)
  })
})

describe('isRemoteAcceptingBrazil', () => {
  it.each([
    ['Worldwide', true],
    ['LATAM', true],
    ['Americas', true],
    ['Brazil', true],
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

describe('matchesCriteria', () => {
  it('matches anything with empty criteria', () => {
    expect(matchesCriteria(job({}), criteria({}))).toBe(true)
  })

  it('requires any include term and no exclude term', () => {
    const node = criteria({ includeTerms: ['node', 'typescript'], excludeTerms: ['júnior'] })
    expect(matchesCriteria(job({ title: 'Dev Node.js Pleno' }), node)).toBe(true)
    expect(matchesCriteria(job({ title: 'Dev Node.js Júnior' }), node)).toBe(false)
    expect(matchesCriteria(job({ title: 'Dev Java Pleno' }), node)).toBe(false)
  })

  it('filters seniority and work mode, keeping unknown values', () => {
    const senior = criteria({ seniorities: ['mid', 'senior'], workModes: ['remote'] })
    expect(matchesCriteria(job({ seniority: 'senior', workMode: 'remote' }), senior)).toBe(true)
    expect(matchesCriteria(job({ seniority: 'junior' }), senior)).toBe(false)
    expect(matchesCriteria(job({ workMode: 'onsite' }), senior)).toBe(false)
    expect(matchesCriteria(job({}), senior)).toBe(true)
  })

  it('locates jobs in Brazil, using the source country when the posting does not say', () => {
    const brazil = criteria({ locations: ['brazil'] })
    expect(matchesCriteria(job({ countryCode: 'BR' }), brazil)).toBe(true)
    expect(matchesCriteria(job({}), brazil)).toBe(false)
    expect(matchesCriteria(job({}), brazil, 'BR')).toBe(true)
    expect(matchesCriteria(job({ countryCode: 'US' }), brazil, 'BR')).toBe(false)
  })

  it('accepts either location when both are chosen', () => {
    const both = criteria({ locations: ['brazil', 'remote_international'] })
    expect(matchesCriteria(job({ countryCode: 'BR', workMode: 'onsite' }), both)).toBe(true)
    expect(matchesCriteria(job({ workMode: 'remote', locationText: 'LATAM' }), both)).toBe(true)
    expect(matchesCriteria(job({ workMode: 'remote', locationText: 'USA' }), both)).toBe(false)
  })
})
