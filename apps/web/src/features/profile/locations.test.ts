import { describe, expect, it } from 'vitest'
import { findLocations, locationOptions } from './locations'

const options = locationOptions({
  countries: ['Brasil', 'Portugal', 'Estados Unidos'],
  cities: {
    AM: ['São Paulo de Olivença'],
    SP: ['Campos do Jordão', 'São José dos Campos', 'São Paulo'],
    RJ: ['Campos dos Goytacazes'],
  },
})

describe('findLocations', () => {
  it('ignores accents and case, the shorter name first', () => {
    expect(findLocations(options, 'sao paulo')).toEqual([
      'São Paulo, SP, Brasil',
      'São Paulo de Olivença, AM, Brasil',
    ])
  })

  it('puts names that start with the text before words inside them', () => {
    expect(findLocations(options, 'campos')).toEqual([
      'Campos do Jordão, SP, Brasil',
      'Campos dos Goytacazes, RJ, Brasil',
      'São José dos Campos, SP, Brasil',
    ])
  })

  it('finds countries and the state abbreviation', () => {
    expect(findLocations(options, 'portu')).toEqual(['Portugal'])
    expect(findLocations(options, 'jose dos campos sp')).toEqual([
      'São José dos Campos, SP, Brasil',
    ])
  })

  it('returns nothing for an empty text and respects the limit', () => {
    expect(findLocations(options, '  ')).toEqual([])
    expect(findLocations(options, 'a', 2)).toHaveLength(2)
  })
})
