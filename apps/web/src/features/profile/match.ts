import type { ProfileSkill, SkillLevel } from '@rumo/contracts'

export const SKILL_LEVEL_LABELS: Record<SkillLevel, string> = {
  experienced: 'Tenho experiência',
  learning: 'Estou aprendendo',
  want_to_learn: 'Quero aprender',
}

/** slug → level, for quick lookups while rendering job cards. */
export function skillLevels(skills: ProfileSkill[] | undefined): Map<string, SkillLevel> {
  return new Map((skills ?? []).map((entry) => [entry.skill, entry.level]))
}

export type SkillComparison = {
  experienced: string[]
  learning: string[]
  wantToLearn: string[]
  /** Not in the profile: the user doesn't know them. */
  missing: string[]
}

/** Splits a job's technologies by what the user knows (the order of the job is kept). */
export function compareSkills(
  jobSkills: string[],
  levels: Map<string, SkillLevel>,
): SkillComparison {
  const result: SkillComparison = { experienced: [], learning: [], wantToLearn: [], missing: [] }
  for (const skill of jobSkills) {
    const level = levels.get(skill)
    if (level === 'experienced') result.experienced.push(skill)
    else if (level === 'learning') result.learning.push(skill)
    else if (level === 'want_to_learn') result.wantToLearn.push(skill)
    else result.missing.push(skill)
  }
  return result
}

/** "Você tem 5 das 7 tecnologias · aprendendo 1 · quer aprender 1". */
export function describeComparison(comparison: SkillComparison, total: number): string {
  if (total === 0) return ''
  const of = total === 1 ? 'da 1 tecnologia' : `das ${total} tecnologias`
  const parts = [`Você tem ${comparison.experienced.length} ${of}`]
  if (comparison.learning.length > 0) parts.push(`aprendendo ${comparison.learning.length}`)
  if (comparison.wantToLearn.length > 0)
    parts.push(`quer aprender ${comparison.wantToLearn.length}`)
  return parts.join(' · ')
}
