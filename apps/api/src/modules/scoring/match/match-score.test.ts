import type { SkillLevel } from '@rumo/contracts'
import { describe, expect, it } from 'vitest'
import { levelOf, type MatchableJob, type MatchProfile, scoreMatch } from './match-score.js'

const profile = (changes: Partial<MatchProfile> = {}): MatchProfile => ({
  skills: new Map<string, SkillLevel>([
    ['java', 'experienced'],
    ['spring', 'experienced'],
    ['typescript', 'experienced'],
    ['kotlin', 'learning'],
    ['go', 'want_to_learn'],
  ]),
  targetSeniorities: ['mid'],
  locations: ['brazil', 'remote_international'],
  workModes: ['remote', 'hybrid'],
  targetRoles: ['Backend', 'Software Engineer'],
  ...changes,
})

const job = (changes: Partial<MatchableJob> = {}): MatchableJob => ({
  title: 'Desenvolvedor(a) Backend Java Pleno',
  seniority: 'mid',
  skills: ['java', 'spring'],
  workMode: 'remote',
  countryCode: 'BR',
  locationText: 'Brasil',
  ...changes,
})

const criterion = <C extends string>(match: ReturnType<typeof scoreMatch>, name: C) =>
  match?.criteria.find((entry) => entry.criterion === name)

describe('scoreMatch', () => {
  it('gives 100 to a job that fits everything', () => {
    const match = scoreMatch(job(), profile())
    expect(match).toMatchObject({ score: 100, level: 'high', version: 1 })
    expect(
      match?.criteria.map((entry) => [entry.criterion, entry.outcome, entry.maxPoints]),
    ).toEqual([
      ['skills', 'match', 50],
      ['seniority', 'match', 25],
      ['role', 'match', 10],
      ['location', 'match', 10],
      ['workMode', 'match', 5],
    ])
  })

  it('is null while the profile is empty', () => {
    const empty = profile({
      skills: new Map(),
      targetSeniorities: [],
      locations: [],
      workModes: [],
      targetRoles: [],
    })
    expect(scoreMatch(job(), empty)).toBeNull()
  })

  it('leaves out what the profile does not fill in and shares its weight', () => {
    const match = scoreMatch(job(), profile({ targetRoles: [], workModes: [] }))
    expect(criterion(match, 'role')).toMatchObject({ outcome: 'not_set', points: 0, maxPoints: 0 })
    // 50 + 25 + 10 = 85 → 59 + 29 + 12 = 100
    expect(match?.criteria.map((entry) => entry.maxPoints)).toEqual([59, 29, 0, 12, 0])
    expect(match?.score).toBe(100)
  })

  it('weighs the main technologies more and credits what the user is learning', () => {
    const match = scoreMatch(
      job({ skills: ['kotlin', 'java', 'rust', 'go'] }),
      profile({ targetSeniorities: [], locations: [], workModes: [], targetRoles: [] }),
    )
    // weights 1, 0.75, 0.6, 0.5 → (0.6 + 0.75 + 0 + 0.15) / 2.85 = 0.526
    expect(match).toMatchObject({ score: 53, level: 'low' })
    expect(criterion(match, 'skills')).toMatchObject({
      outcome: 'partial',
      experienced: ['java'],
      learning: ['kotlin'],
      wantToLearn: ['go'],
      missing: ['rust'],
    })
  })

  it('counts only the first technologies of long lists', () => {
    const extra = Array.from({ length: 15 }, (_, index) => `extra-${index}`)
    const match = scoreMatch(job({ skills: ['java', 'spring', ...extra] }), profile())
    const skills = criterion(match, 'skills')
    expect(skills && 'missing' in skills ? skills.missing : []).toHaveLength(8)
  })

  it('gives half the technology points to a job that names none', () => {
    const match = scoreMatch(
      job({ title: 'Customer Service Representative', skills: [] }),
      profile(),
    )
    expect(criterion(match, 'skills')).toMatchObject({ outcome: 'unknown', points: 25 })
    expect(criterion(match, 'role')).toMatchObject({ outcome: 'miss', matched: null })
    expect(match).toMatchObject({ score: 65, level: 'medium' })
  })

  it('puts the bars for high and medium at 85 and 65', () => {
    expect([levelOf(85), levelOf(84), levelOf(65), levelOf(64)]).toEqual([
      'high',
      'medium',
      'medium',
      'low',
    ])
  })

  it('gives half the seniority points one level away and none further', () => {
    expect(
      criterion(scoreMatch(job({ seniority: 'senior' }), profile()), 'seniority'),
    ).toMatchObject({ outcome: 'partial', points: 13 })
    expect(
      criterion(scoreMatch(job({ seniority: 'staff' }), profile()), 'seniority'),
    ).toMatchObject({ outcome: 'miss', points: 0 })
    expect(
      criterion(scoreMatch(job({ seniority: 'manager' }), profile()), 'seniority'),
    ).toMatchObject({ outcome: 'miss' })
  })

  it('gives half the points when the job does not say', () => {
    const match = scoreMatch(
      job({ seniority: null, workMode: null, countryCode: null, locationText: null }),
      profile(),
    )
    expect(criterion(match, 'seniority')).toMatchObject({ outcome: 'unknown', points: 13 })
    expect(criterion(match, 'workMode')).toMatchObject({ outcome: 'unknown', points: 3 })
    expect(criterion(match, 'location')).toMatchObject({ outcome: 'unknown', points: 5 })
  })

  it('finds the roles of interest as whole words in the title', () => {
    const fde = profile({ targetRoles: ['FDE', 'Forward Deployed'] })
    expect(
      criterion(scoreMatch(job({ title: 'Forward-Deployed Engineer' }), fde), 'role'),
    ).toMatchObject({ outcome: 'match', matched: 'Forward Deployed' })
    expect(criterion(scoreMatch(job({ title: 'Frontend Engineer' }), fde), 'role')).toMatchObject({
      outcome: 'miss',
    })
  })

  it('checks where the job is, using the source country when the posting does not say', () => {
    const onlyBrazil = profile({ locations: ['brazil'] })
    const abroad = job({ countryCode: null, locationText: 'Remote - Worldwide' })
    expect(criterion(scoreMatch(abroad, onlyBrazil), 'location')).toMatchObject({
      outcome: 'miss',
      job: 'remote_international',
    })
    const unsaid = job({ countryCode: null, locationText: null })
    expect(criterion(scoreMatch(unsaid, onlyBrazil, 'BR'), 'location')).toMatchObject({
      outcome: 'match',
      job: 'brazil',
    })
  })

  it('checks the work mode', () => {
    expect(criterion(scoreMatch(job({ workMode: 'onsite' }), profile()), 'workMode')).toMatchObject(
      { outcome: 'miss', points: 0 },
    )
  })
})
