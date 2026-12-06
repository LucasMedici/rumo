import { describe, expect, it } from 'vitest'
import {
  activeFilterCount,
  discoverApiParams,
  EMPTY_FILTERS,
  filtersFromParams,
  filtersToParams,
} from './filters'

const SEARCH_ID = '019abc12-0000-7000-8000-00000000a5e1'

describe('filtersFromParams', () => {
  it('reads the filters from the URL', () => {
    const params = new URLSearchParams(
      `q=node&busca=${SEARCH_ID}&nivel=mid,unknown&modalidade=remote&onde=brazil&fonte=himalayas&tecnologia=nodejs,cobol&novas=1&descartadas=1&job=x`,
    )
    expect(filtersFromParams(params)).toEqual({
      q: 'node',
      searchId: SEARCH_ID,
      seniority: ['mid', 'unknown'],
      workMode: ['remote'],
      location: ['brazil'],
      source: ['himalayas'],
      skill: ['nodejs'],
      newOnly: true,
      dismissed: true,
      sort: 'recent',
    })
  })

  it('ignores unknown values (old or hand-edited links)', () => {
    const params = new URLSearchParams('busca=123&nivel=wizard,senior&fonte=linkedin&novas=yes')
    expect(filtersFromParams(params)).toEqual({ ...EMPTY_FILTERS, seniority: ['senior'] })
  })
})

describe('filtersToParams', () => {
  it('writes the filters and keeps the other params', () => {
    const params = filtersToParams(
      { ...EMPTY_FILTERS, q: ' java ', seniority: ['mid'], newOnly: true },
      new URLSearchParams('job=abc&nivel=senior'),
    )
    expect(params.toString()).toBe('job=abc&q=java&nivel=mid&novas=1')
  })

  it('can drop the selected job (filters changed: select the first result again)', () => {
    const params = filtersToParams(EMPTY_FILTERS, new URLSearchParams('job=abc&q=x'), {
      drop: ['job'],
    })
    expect(params.toString()).toBe('')
  })

  it('round-trips', () => {
    const filters = { ...EMPTY_FILTERS, location: ['brazil', 'remote_international'], q: 'fde' }
    expect(filtersFromParams(filtersToParams(filters, new URLSearchParams()))).toEqual(filters)
  })
})

describe('discoverApiParams', () => {
  it('builds the API query; "só novas" uses the latest search start', () => {
    const params = discoverApiParams(
      { ...EMPTY_FILTERS, searchId: SEARCH_ID, workMode: ['remote', 'hybrid'], newOnly: true },
      '2026-11-30T12:00:00.000Z',
    )
    expect(Object.fromEntries(params)).toEqual({
      searchId: SEARCH_ID,
      workMode: 'remote,hybrid',
      foundSince: '2026-11-30T12:00:00.000Z',
    })
  })

  it('asks for the dismissed jobs only when that view is on', () => {
    expect(discoverApiParams({ ...EMPTY_FILTERS, dismissed: true }, null).toString()).toBe(
      'dismissed=true',
    )
  })

  it('without any search yet, "só novas" has nothing to compare with', () => {
    expect(discoverApiParams({ ...EMPTY_FILTERS, newOnly: true }, null).toString()).toBe('')
  })
})

describe('activeFilterCount', () => {
  it('counts each chosen value', () => {
    expect(activeFilterCount(EMPTY_FILTERS)).toBe(0)
    expect(
      activeFilterCount({ ...EMPTY_FILTERS, q: 'x', seniority: ['mid', 'senior'], newOnly: true }),
    ).toBe(4)
  })
})

describe('sort', () => {
  it('reads and writes "ordem=compatibilidade", keeping the default out of the URL', () => {
    const filters = filtersFromParams(new URLSearchParams('ordem=compatibilidade&nivel=mid'))
    expect(filters).toMatchObject({ sort: 'match', seniority: ['mid'] })
    expect(filtersToParams(filters, new URLSearchParams()).toString()).toBe(
      'nivel=mid&ordem=compatibilidade',
    )
    expect(discoverApiParams(filters, null).get('sort')).toBe('match')
    expect(filtersToParams(EMPTY_FILTERS, new URLSearchParams()).toString()).toBe('')
    expect(filtersFromParams(new URLSearchParams('ordem=outra')).sort).toBe('recent')
  })

  it('is not counted as a filter', () => {
    expect(activeFilterCount({ ...EMPTY_FILTERS, sort: 'match' })).toBe(0)
  })
})
