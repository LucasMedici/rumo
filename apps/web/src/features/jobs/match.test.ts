import type { MatchCriterionResult } from '@rumo/contracts'
import { describe, expect, it } from 'vitest'
import { describeCriterion } from './match'

const points = { points: 10, maxPoints: 10 }

describe('describeCriterion', () => {
  it('tells what to fill in when the profile does not say', () => {
    expect(
      describeCriterion({
        criterion: 'role',
        outcome: 'not_set',
        points: 0,
        maxPoints: 0,
        matched: null,
      }),
    ).toBe('Adicione cargos de interesse no Perfil (ex.: Backend, FDE).')
  })

  it('splits the technologies by what the user knows', () => {
    const skills: MatchCriterionResult = {
      criterion: 'skills',
      outcome: 'partial',
      ...points,
      experienced: ['java', 'spring'],
      learning: ['kotlin'],
      wantToLearn: [],
      missing: ['go', 'rust', 'php', 'ruby', 'elixir'],
    }
    expect(describeCriterion(skills)).toBe(
      'Você tem 2 das 8 tecnologias principais · aprendendo Kotlin · faltam Go, Rust, PHP, Ruby e mais 1.',
    )
    expect(
      describeCriterion({
        ...skills,
        experienced: [],
        learning: [],
        missing: [],
        outcome: 'unknown',
      }),
    ).toBe('A vaga não cita nenhuma tecnologia que o Rumo reconhece (conta metade).')
  })

  it('compares the seniority with the one wanted', () => {
    const base = {
      criterion: 'seniority' as const,
      ...points,
      wanted: ['mid' as const, 'senior' as const],
    }
    expect(describeCriterion({ ...base, outcome: 'match', job: 'mid' })).toBe(
      'Pleno, como no seu perfil.',
    )
    expect(describeCriterion({ ...base, outcome: 'miss', job: 'intern' })).toBe(
      'Estágio: longe do que você procura (Pleno ou Sênior).',
    )
    expect(describeCriterion({ ...base, outcome: 'unknown', job: null })).toBe(
      'A vaga não informa a senioridade (conta metade).',
    )
  })

  it('explains the location and the work mode', () => {
    expect(
      describeCriterion({ criterion: 'location', outcome: 'miss', ...points, job: null }),
    ).toBe('Fora do Brasil e sem aceitar quem mora aqui.')
    expect(
      describeCriterion({ criterion: 'workMode', outcome: 'miss', ...points, job: 'onsite' }),
    ).toBe('Presencial, que não está no seu perfil.')
  })
})
