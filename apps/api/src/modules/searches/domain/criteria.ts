import type { SearchCriteria, Seniority, WorkMode } from '@rumo/contracts'
import { locationScope } from '../../jobs/domain/location-scope.js'

/** What the criteria look at: fields of a normalized job (SourceJob). */
export type MatchableJob = {
  title: string
  seniority: Seniority | null
  workMode: WorkMode | null
  countryCode: string | null
  locationText: string | null
}

/** "(a)", "(o)", "(as)", "(os)", "(es)" and "/a" endings: "Desenvolvedor(a)" → "desenvolvedor". */
const GENDER_ENDINGS = /\s?\((?:a|o|as|os|es)\)|\/(?:a|as)\b/g

/** Feminine forms of common role words, so a term matches "Pessoa Desenvolvedora" too. */
const FEMININE: Record<string, string> = {
  desenvolvedora: 'desenvolvedor',
  desenvolvedoras: 'desenvolvedor',
  engenheira: 'engenheiro',
  engenheiras: 'engenheiro',
  programadora: 'programador',
  arquiteta: 'arquiteto',
  especialista: 'especialista',
}

/**
 * Lowercase words without accents or gender endings. Keeps "#" and "+" ("c#", "c++");
 * everything else splits words ("Node.js" → node, js; "Back-end" → back, end).
 */
export function words(text: string): string[] {
  return text
    .normalize('NFKD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(GENDER_ENDINGS, '')
    .split(/[^a-z0-9#+]+/)
    .filter(Boolean)
    .map((word) => FEMININE[word] ?? word)
}

/**
 * Whole-word match of a term in a title, tolerant to spacing and hyphens: "back end",
 * "back-end" and "backend" are the same term; "node" matches "Node.js" but "java" never
 * matches "JavaScript".
 */
export function hasTerm(titleWords: string[], termWords: string[]): boolean {
  if (termWords.length === 0) return false

  for (let start = 0; start + termWords.length <= titleWords.length; start++) {
    if (termWords.every((word, offset) => titleWords[start + offset] === word)) return true
  }

  const compactTerm = termWords.join('')
  for (let start = 0; start < titleWords.length; start++) {
    if (titleWords[start] === compactTerm) return true
    if (`${titleWords[start]}${titleWords[start + 1] ?? ''}` === compactTerm) return true
  }
  return false
}

export type CompiledCriteria = {
  include: string[][]
  exclude: string[][]
  seniorities: Set<Seniority>
  workModes: Set<WorkMode>
  locations: Set<SearchCriteria['locations'][number]>
}

/** Pre-splits the terms once per search (a run checks hundreds of postings). */
export function compileCriteria(criteria: SearchCriteria): CompiledCriteria {
  const split = (terms: string[]) => terms.map(words).filter((term) => term.length > 0)
  return {
    include: split(criteria.includeTerms),
    exclude: split(criteria.excludeTerms),
    seniorities: new Set(criteria.seniorities),
    workModes: new Set(criteria.workModes),
    locations: new Set(criteria.locations),
  }
}

/**
 * Does the job fit the search? Empty criteria mean "any"; an unknown seniority or work mode
 * passes (we can't tell). `homeCountry` is the source's country for postings that don't say
 * (Brazilian community boards).
 */
export function matchesCriteria(
  job: MatchableJob,
  criteria: CompiledCriteria,
  homeCountry: string | null = null,
): boolean {
  const title = words(job.title)
  if (criteria.include.length > 0 && !criteria.include.some((term) => hasTerm(title, term))) {
    return false
  }
  if (criteria.exclude.some((term) => hasTerm(title, term))) return false
  if (criteria.seniorities.size > 0 && job.seniority && !criteria.seniorities.has(job.seniority)) {
    return false
  }
  if (criteria.workModes.size > 0 && job.workMode && !criteria.workModes.has(job.workMode)) {
    return false
  }
  if (criteria.locations.size > 0) {
    const scope = locationScope(job, homeCountry)
    if (!scope || !criteria.locations.has(scope)) return false
  }
  return true
}
