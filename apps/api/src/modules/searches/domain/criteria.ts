import type { SearchCriteria, Seniority, WorkMode } from '@rumo/contracts'
import { locationScope } from '../../jobs/domain/location-scope.js'
import { hasTerm, words } from '../../jobs/domain/words.js'

// Shared word matching (also used to find technologies in job texts).
export { hasTerm, words }

/** What the criteria look at: fields of a normalized job (SourceJob). */
export type MatchableJob = {
  title: string
  seniority: Seniority | null
  workMode: WorkMode | null
  countryCode: string | null
  locationText: string | null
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
