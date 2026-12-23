import { describe, expect, it } from 'vitest'
import {
  findInvention,
  numberSet,
  numbersIn,
  practicedTechnologies,
  seniorityChange,
  seniorityClaims,
  seniorityInvention,
  senioritySet,
  technologySet,
} from './facts.js'

describe('numbersIn', () => {
  const values = (text: string) => numbersIn(text).map((n) => n.value)

  it('compares numbers by their value, whatever the separators', () => {
    expect(values('1.000 pedidos, 1,000 orders, 1,5 s, 1.5 s, 40%')).toEqual([
      '1000',
      '1000',
      '1.5',
      '1.5',
      '40',
    ])
    expect(values('1.200.000 e 1,200,000')).toEqual(['1200000', '1200000'])
    expect(values('R$ 1.200,50 = 1,200.50')).toEqual(['1200.50', '1200.50'])
    expect(values('0,125 = 0.125')).toEqual(['0.125', '0.125'])
  })

  it('ignores leading zeros and keeps versions and dates whole', () => {
    expect(values('05 squads')).toEqual(['5'])
    expect(values('1.2.3 em 12.05.2024')).toEqual(['1.2.3', '12.05.2024'])
  })
})

describe('findInvention', () => {
  const source = 'Reduzi em 40% o tempo de resposta da API de 1.200 ms com Redis'
  const allowed = { numbers: numberSet(source), technologies: technologySet(source) }

  it('accepts a translation that keeps the facts', () => {
    expect(
      findInvention('Cut API response time by 40% (from 1,200 ms) using Redis', allowed),
    ).toBeNull()
  })

  it('catches a number that is not in the source', () => {
    expect(findInvention('Cut API response time by 60% using Redis', allowed)).toEqual({
      reason: 'number',
      term: '60',
    })
  })

  it('catches a decimal that lost its separator', () => {
    const errorRate = { numbers: numberSet('Erros em 1,5%'), technologies: new Set<string>() }
    expect(findInvention('Errors at 1.5%', errorRate)).toBeNull()
    expect(findInvention('Errors at 15%', errorRate)).toEqual({ reason: 'number', term: '15' })
  })

  it('catches abbreviated numbers too (the rule is to keep them as written)', () => {
    expect(findInvention('Served 1.2k requests per second', allowed)).toMatchObject({
      reason: 'number',
    })
  })

  it('catches a technology that is not in the source', () => {
    expect(findInvention('Cut API latency by 40% with Redis and Kafka', allowed)).toEqual({
      reason: 'technology',
      term: 'Kafka',
    })
  })
})

describe('seniorityChange', () => {
  it('allows translating or dropping the seniority', () => {
    expect(seniorityChange('Desenvolvedor Back-end Pleno', 'Mid-level Backend Developer')).toBe(
      null,
    )
    expect(seniorityChange('Desenvolvedor Back-end Pleno', 'Backend Developer')).toBeNull()
    expect(seniorityChange('Engenheiro de Software Sênior', 'Senior Software Engineer')).toBeNull()
  })

  it('catches a promotion', () => {
    expect(seniorityChange('Desenvolvedor Back-end Pleno', 'Senior Backend Developer')).toEqual({
      reason: 'seniority',
      term: 'senior',
    })
    expect(seniorityChange('Desenvolvedor Back-end', 'Backend Tech Lead')).toEqual({
      reason: 'seniority',
      term: 'lead',
    })
  })
})

describe('internships', () => {
  it('a title keeps saying it was an internship', () => {
    const original = 'Estagiário de Desenvolvimento'
    expect(seniorityChange(original, 'Software Development Intern')).toBeNull()
    expect(seniorityChange(original, 'Software Developer')).toEqual({
      reason: 'internship',
      term: original,
    })
    expect(seniorityChange(original, 'Junior Developer')).toMatchObject({ reason: 'seniority' })
  })

  it('a text about an internship does not claim a junior job', () => {
    const intern = senioritySet(['Estagiário de Desenvolvimento'])
    expect(seniorityInvention('As a junior developer, wrote tests.', intern)).toMatchObject({
      term: 'junior',
    })
    expect(seniorityInvention('As an intern, wrote tests.', intern)).toBeNull()
  })
})

describe('practicedTechnologies', () => {
  it('leaves out what is only being studied', () => {
    expect(practicedTechnologies('Trabalho com Node.js. Estudando Kafka.')).toEqual(
      new Set(['nodejs']),
    )
    expect(practicedTechnologies('Backend · Node.js · Learning Kafka')).toEqual(new Set(['nodejs']))
    expect(practicedTechnologies('Tenho interesse em Kafka', null)).toEqual(new Set())
  })

  it('counts a technology that is also used', () => {
    expect(practicedTechnologies('Uso Kafka há 3 anos.\nEstudando Kafka Streams.')).toEqual(
      new Set(['kafka']),
    )
  })
})

describe('seniorityInvention (free text)', () => {
  const pleno = senioritySet(['Desenvolvedor Back-end Pleno'])

  it('catches a promotion in a sentence', () => {
    expect(
      seniorityInvention('Senior Backend Engineer and Tech Lead focused on Node.js APIs.', pleno),
    ).toEqual({ reason: 'seniority', term: 'senior' })
    expect(seniorityInvention('Atuei como líder técnico do time.', pleno)).toEqual({
      reason: 'seniority',
      term: 'lead',
    })
  })

  it('accepts the profile own level, lower levels and the ones the profile shows', () => {
    expect(seniorityInvention('Mid-level developer mentoring junior engineers.', pleno)).toBeNull()
    expect(
      seniorityInvention('Senior engineer.', senioritySet(['Engenheiro de Software Sênior'])),
    ).toBeNull()
    expect(
      seniorityInvention('Tech lead of the payments team.', senioritySet(['Tech Lead'])),
    ).toBeNull()
  })

  it('reads prose, not titles: common words are not claims', () => {
    expect(
      seniorityClaims('Meu principal foco são APIs; trabalhei numa empresa mid-sized.'),
    ).toEqual([])
    expect(seniorityClaims('Reported to the director of operations.')).toEqual([])
    expect(seniorityClaims('Semi Senior developer')).toEqual(['mid'])
  })

  it('a profile without levels: lower levels pass, senior does not', () => {
    const none = senioritySet(['Desenvolvedor Back-end'])
    expect(seniorityInvention('Junior developer.', none)).toBeNull()
    expect(seniorityInvention('Senior developer.', none)).toMatchObject({ term: 'senior' })
  })
})
