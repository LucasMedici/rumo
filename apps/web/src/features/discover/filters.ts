import {
  type DiscoverSort,
  searchLocations,
  seniorities,
  skillSlugs,
  sourceKeys,
  UNKNOWN,
  workModes,
} from '@rumo/contracts'

/** Filters of "Descobrir", kept in the URL so reloading or sharing the link keeps them. */
export type DiscoverFilters = {
  q: string
  searchId: string | null
  seniority: string[]
  workMode: string[]
  location: string[]
  source: string[]
  /** Technologies the job must ask for (all of them). */
  skill: string[]
  /** Only the jobs found by the latest "Buscar vagas" ("Nova"). */
  newOnly: boolean
  /** Only the dismissed jobs (to restore one); otherwise they are hidden. */
  dismissed: boolean
  /** Newest first or best fit first (Match Score). Not a filter: "Limpar" keeps it. */
  sort: DiscoverSort
}

export const EMPTY_FILTERS: DiscoverFilters = {
  q: '',
  searchId: null,
  seniority: [],
  workMode: [],
  location: [],
  source: [],
  skill: [],
  newOnly: false,
  dismissed: false,
  sort: 'recent',
}

/** URL keys (pt-BR, they show in the address bar): /discover?nivel=mid&onde=brazil&novas=1 */
const KEYS = {
  q: 'q',
  searchId: 'busca',
  seniority: 'nivel',
  workMode: 'modalidade',
  location: 'onde',
  source: 'fonte',
  skill: 'tecnologia',
  newOnly: 'novas',
  dismissed: 'descartadas',
  sort: 'ordem',
} as const

/** ?ordem=compatibilidade (the default, newest first, stays out of the URL). */
const BEST_FIT = 'compatibilidade'

const ALLOWED = {
  seniority: new Set<string>([...seniorities, UNKNOWN]),
  workMode: new Set<string>([...workModes, UNKNOWN]),
  location: new Set<string>(searchLocations),
  source: new Set<string>(sourceKeys),
  skill: new Set<string>(skillSlugs),
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** Reads the filters from the URL, ignoring unknown values (old or hand-edited links). */
export function filtersFromParams(params: URLSearchParams): DiscoverFilters {
  const list = (key: keyof typeof ALLOWED) =>
    (params.get(KEYS[key]) ?? '').split(',').filter((value) => ALLOWED[key].has(value))
  const searchId = params.get(KEYS.searchId)
  return {
    q: params.get(KEYS.q)?.slice(0, 100) ?? '',
    searchId: searchId && UUID.test(searchId) ? searchId : null,
    seniority: list('seniority'),
    workMode: list('workMode'),
    location: list('location'),
    source: list('source'),
    skill: list('skill'),
    newOnly: params.get(KEYS.newOnly) === '1',
    dismissed: params.get(KEYS.dismissed) === '1',
    sort: params.get(KEYS.sort) === BEST_FIT ? 'match' : 'recent',
  }
}

/** Writes the filters into the URL, keeping other params (e.g. `job`) unless told otherwise. */
export function filtersToParams(
  filters: DiscoverFilters,
  current: URLSearchParams,
  { drop = [] }: { drop?: string[] } = {},
): URLSearchParams {
  const params = new URLSearchParams(current)
  for (const key of [...Object.values(KEYS), ...drop]) params.delete(key)
  if (filters.q.trim()) params.set(KEYS.q, filters.q.trim())
  if (filters.searchId) params.set(KEYS.searchId, filters.searchId)
  for (const key of ['seniority', 'workMode', 'location', 'source', 'skill'] as const) {
    if (filters[key].length > 0) params.set(KEYS[key], filters[key].join(','))
  }
  if (filters.newOnly) params.set(KEYS.newOnly, '1')
  if (filters.dismissed) params.set(KEYS.dismissed, '1')
  if (filters.sort === 'match') params.set(KEYS.sort, BEST_FIT)
  return params
}

/** Query string for GET /discover. "Só novas" needs when the latest search started. */
export function discoverApiParams(
  filters: DiscoverFilters,
  latestSearchStartedAt: string | null | undefined,
): URLSearchParams {
  const params = new URLSearchParams()
  if (filters.q.trim()) params.set('q', filters.q.trim())
  if (filters.searchId) params.set('searchId', filters.searchId)
  for (const key of ['seniority', 'workMode', 'location', 'source', 'skill'] as const) {
    if (filters[key].length > 0) params.set(key, filters[key].join(','))
  }
  if (filters.newOnly && latestSearchStartedAt) params.set('foundSince', latestSearchStartedAt)
  if (filters.dismissed) params.set('dismissed', 'true')
  if (filters.sort === 'match') params.set('sort', 'match')
  return params
}

export function activeFilterCount(filters: DiscoverFilters): number {
  return (
    (filters.q.trim() ? 1 : 0) +
    (filters.searchId ? 1 : 0) +
    filters.seniority.length +
    filters.workMode.length +
    filters.location.length +
    filters.source.length +
    filters.skill.length +
    (filters.newOnly ? 1 : 0) +
    (filters.dismissed ? 1 : 0)
  )
}
