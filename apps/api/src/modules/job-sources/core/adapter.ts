import type { z } from 'zod'
import type { HttpClient } from '../../../infra/http/http-client.js'
import type { SourceJob } from '../../jobs/domain/source-job.js'

/** A posting exactly as the source returned it. */
export type RawPosting = {
  /** The posting's id at the source (unique per source). */
  externalId: string
  payload: unknown
}

/** A posting converted to Rumo's format (validated by the jobs module before saving). */
export type NormalizedPosting = SourceJob

/**
 * What to fetch: the union of every search that uses this source in a run. The source is
 * fetched once per run; Rumo then applies each search's criteria to every posting, so a source
 * may return more than asked (it should never return less).
 */
export type FetchQuery<TOptions> = {
  /** Union of the searches' title terms (for sources with a search API; may be empty = all). */
  terms: string[]
  /** This source's options, one per search (e.g. which GitHub repositories). */
  options: TOptions[]
  /** Older postings are dropped by the retention policy: sources sorted by date can stop early. */
  postedAfter: Date | null
}

export type FetchContext = {
  http: HttpClient
  /** Describes what is happening now, shown in the progress panel ("backend-br/vagas · página 2"). */
  report(stage: string): void
}

/**
 * Contract every job source implements. Adding a source = a new folder under `adapters/`
 * implementing this interface + one line in the registry. The ingestion core never changes.
 */
export interface JobSourceAdapter<TOptions = unknown> {
  /** Matches `job_sources.key`. */
  readonly key: string
  /** Validates a search's options for this source (contracts: `searchSourceSchema`). */
  readonly optionsSchema: z.ZodType<TOptions, unknown>
  /**
   * Version of this adapter's normalization. Bump it whenever `normalize` (or a shared rule it
   * uses) changes: it is part of the raw payload hash, so the next run re-normalizes every
   * posting of this source instead of skipping "unchanged" ones.
   */
  readonly normalizationVersion: number
  /** Minimum time between two fetches of this source (its terms / courtesy). */
  readonly minIntervalMs: number
  /** Country assumed when a posting doesn't say (Brazilian community boards → "BR"). */
  readonly homeCountry?: string
  /**
   * Every posting it returns is open right now (company career boards list only open jobs), so
   * the "published too long ago" retention rule doesn't apply: an old posting is still a real job.
   */
  readonly alwaysCurrent?: boolean
  /** Streams the postings, page by page. */
  fetch(query: FetchQuery<TOptions>, context: FetchContext): AsyncIterable<RawPosting>
  /** Converts one posting; throws when the payload is unusable (counted as a failed item). */
  normalize(posting: RawPosting): NormalizedPosting
}
