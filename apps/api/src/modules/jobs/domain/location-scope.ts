import type { WorkMode } from '@rumo/contracts'
import { countriesMentioned } from './location.js'

/** The fields that say where a job is. */
export type LocatableJob = {
  workMode: WorkMode | null
  countryCode: string | null
  locationText: string | null
}

/** Where a job is, for someone living in Brazil. */
export type LocationScope = 'brazil' | 'remote_international'

/** Remote jobs that say they accept people abroad (or don't restrict where). */
const ACCEPTS_BRAZIL =
  /\b(worldwide|anywhere|global|international|latam|latin america|south america|americas|brazil|brasil)\b/i
/** Places/regions that leave Brazil out ("Remote - US", "EMEA", "Europe only"). */
const OTHER_REGION =
  /\b(us|usa|u\.s\.|united states|canada|uk|united kingdom|europe|eu|emea|apac|asia|africa|oceania|australia|india)\b/i

/** A remote job abroad that someone living in Brazil could take. */
export function isRemoteAcceptingBrazil(job: LocatableJob): boolean {
  const location = job.locationText?.trim() ?? ''
  const remote = job.workMode === 'remote' || (job.workMode === null && /\bremot/i.test(location))
  if (!remote || job.countryCode === 'BR') return false
  if (!location) return true // remote with no restriction stated
  if (ACCEPTS_BRAZIL.test(location)) return true
  if (job.countryCode) return false
  if ([...countriesMentioned(location)].some((country) => country !== 'BR')) return false
  return !OTHER_REGION.test(location)
}

/**
 * "brazil" (on-site, hybrid or remote in Brazil), "remote_international" (remote abroad,
 * accepting Brazil) or null (somewhere else). `homeCountry` is the source's country for postings
 * that don't say (Brazilian community boards).
 */
export function locationScope(
  job: LocatableJob,
  homeCountry: string | null = null,
): LocationScope | null {
  if ((job.countryCode ?? homeCountry) === 'BR') return 'brazil'
  return isRemoteAcceptingBrazil(job) ? 'remote_international' : null
}
