import { describe, expect, it } from 'vitest'
import { compareSkills, describeComparison, skillLevels } from './match'

const levels = skillLevels([
  { skill: 'nodejs', level: 'experienced' },
  { skill: 'postgresql', level: 'experienced' },
  { skill: 'kafka', level: 'learning' },
  { skill: 'rust', level: 'want_to_learn' },
])

describe('compareSkills', () => {
  it('splits the job technologies by what the user knows, keeping the job order', () => {
    expect(compareSkills(['nodejs', 'kafka', 'aws', 'postgresql', 'rust'], levels)).toEqual({
      experienced: ['nodejs', 'postgresql'],
      learning: ['kafka'],
      wantToLearn: ['rust'],
      missing: ['aws'],
    })
  })
})

describe('describeComparison', () => {
  it('summarizes the comparison', () => {
    const jobSkills = ['nodejs', 'kafka', 'aws', 'postgresql', 'rust']
    expect(describeComparison(compareSkills(jobSkills, levels), jobSkills.length)).toBe(
      'Você tem 2 das 5 tecnologias · aprendendo 1 · quer aprender 1',
    )
    expect(describeComparison(compareSkills(['aws'], levels), 1)).toBe('Você tem 0 da 1 tecnologia')
  })

  it('says nothing when the job lists no technologies', () => {
    expect(describeComparison(compareSkills([], levels), 0)).toBe('')
  })
})
