import {
  type MatchCriterion,
  type MatchCriterionResult,
  type MatchLevel,
  type MatchOutcome,
  skillName,
} from '@rumo/contracts'
import { LOCATION_LABELS } from '@/features/searches/format'
import { SENIORITY_LABELS, WORK_MODE_LABELS } from './format'

export const MATCH_LEVEL_LABELS: Record<MatchLevel, string> = {
  high: 'Alta',
  medium: 'Média',
  low: 'Baixa',
}

export const MATCH_CRITERION_LABELS: Record<MatchCriterion, string> = {
  skills: 'Tecnologias',
  seniority: 'Senioridade',
  role: 'Cargo de interesse',
  location: 'Local',
  workMode: 'Modalidade',
}

/** For screen readers (the breakdown shows the outcome as an icon). */
export const MATCH_OUTCOME_LABELS: Record<MatchOutcome, string> = {
  match: 'Combina',
  partial: 'Combina em parte',
  miss: 'Não combina',
  unknown: 'A vaga não informa',
  not_set: 'Não preenchido no perfil',
}

const NOT_SET: Record<MatchCriterion, string> = {
  skills: 'Marque as suas tecnologias no Perfil para comparar.',
  seniority: 'Escolha a senioridade que procura no Perfil.',
  role: 'Adicione cargos de interesse no Perfil (ex.: Backend, FDE).',
  location: 'Escolha onde quer trabalhar no Perfil.',
  workMode: 'Escolha as modalidades que aceita no Perfil.',
}

/** "Kotlin, Go, Rust e mais 2". */
function names(skills: string[], max = 4): string {
  const shown = skills.slice(0, max).map(skillName).join(', ')
  return skills.length > max ? `${shown} e mais ${skills.length - max}` : shown
}

const orList = (items: string[]) =>
  items.length <= 1 ? (items[0] ?? '') : `${items.slice(0, -1).join(', ')} ou ${items.at(-1)}`

/** The reason behind one criterion, in a sentence. */
export function describeCriterion(result: MatchCriterionResult): string {
  if (result.outcome === 'not_set') return NOT_SET[result.criterion]

  switch (result.criterion) {
    case 'skills': {
      const total =
        result.experienced.length +
        result.learning.length +
        result.wantToLearn.length +
        result.missing.length
      if (total === 0)
        return 'A vaga não cita nenhuma tecnologia que o Rumo reconhece (conta metade).'
      const parts = [
        total === 1
          ? `Você tem ${result.experienced.length} da 1 tecnologia principal`
          : `Você tem ${result.experienced.length} das ${total} tecnologias principais`,
      ]
      if (result.learning.length > 0) parts.push(`aprendendo ${names(result.learning)}`)
      if (result.wantToLearn.length > 0) parts.push(`quer aprender ${names(result.wantToLearn)}`)
      if (result.missing.length > 0) parts.push(`faltam ${names(result.missing)}`)
      return `${parts.join(' · ')}.`
    }
    case 'seniority': {
      if (!result.job) return 'A vaga não informa a senioridade (conta metade).'
      const job = SENIORITY_LABELS[result.job]
      const wanted = orList(result.wanted.map((level) => SENIORITY_LABELS[level]))
      if (result.outcome === 'match') return `${job}, como no seu perfil.`
      if (result.outcome === 'partial') return `${job}: um nível de diferença de ${wanted}.`
      return `${job}: longe do que você procura (${wanted}).`
    }
    case 'role':
      return result.matched
        ? `O título tem “${result.matched}”.`
        : 'O título não tem nenhum dos seus cargos de interesse.'
    case 'location':
      if (result.outcome === 'unknown') return 'A vaga não diz onde é (conta metade).'
      if (!result.job) return 'Fora do Brasil e sem aceitar quem mora aqui.'
      return result.outcome === 'match'
        ? `${LOCATION_LABELS[result.job]}, como no seu perfil.`
        : `${LOCATION_LABELS[result.job]}, que não está no seu perfil.`
    case 'workMode':
      if (!result.job) return 'A vaga não informa a modalidade (conta metade).'
      return result.outcome === 'match'
        ? `${WORK_MODE_LABELS[result.job]}, como no seu perfil.`
        : `${WORK_MODE_LABELS[result.job]}, que não está no seu perfil.`
  }
}
