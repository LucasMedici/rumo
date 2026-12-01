import { describe, expect, it } from 'vitest'
import { matchesText, normalizeText } from './text-search.js'

describe('normalizeText', () => {
  it('drops accents, case and extra spaces', () => {
    expect(normalizeText('  Engenheiro(a)  de Software SÊNIOR ')).toBe(
      'engenheiro(a) de software senior',
    )
  })
})

describe('matchesText', () => {
  const job = ['Desenvolvedor(a) Backend Sênior - Node.js', 'Mimix AI']

  it('finds every typed word in the title or the company, ignoring accents and case', () => {
    expect(matchesText('senior node', job)).toBe(true)
    expect(matchesText('NODE.JS mimix', job)).toBe(true)
    expect(matchesText('desenvolv', job)).toBe(true) // partial words while typing
  })

  it('requires all the words', () => {
    expect(matchesText('node java', job)).toBe(false)
  })

  it('matches everything with an empty query', () => {
    expect(matchesText('   ', job)).toBe(true)
  })
})
