import { describe, expect, it } from 'vitest'
import {
  displayUrl,
  formatDuration,
  formatNationalPhone,
  formatPeriod,
  groupSkills,
  monthsBetween,
  nationalPhoneDigits,
  parseLines,
  sortExperiences,
  toInternationalPhone,
} from './format'

describe('formatPeriod', () => {
  const now = new Date('2026-12-08T12:00:00')

  it('shows the range and the duration, counting both months', () => {
    expect(formatPeriod('2022-01', '2024-03')).toBe('jan de 2022 – mar de 2024 · 2 anos e 3 meses')
  })

  it('treats a current job as "o momento"', () => {
    expect(formatPeriod('2026-01', null, { current: true, now })).toBe(
      'jan de 2026 – o momento · 1 ano',
    )
  })

  it('shows only the date informed (optional in education)', () => {
    expect(formatPeriod(null, '2020-12')).toBe('dez de 2020')
    expect(formatPeriod('2018-02', null)).toBe('fev de 2018')
    expect(formatPeriod(null, null)).toBeNull()
  })
})

describe('durations', () => {
  it('counts whole months between two dates, both included', () => {
    expect(monthsBetween('2024-01', '2024-01')).toBe(1)
    expect(monthsBetween('2023-11', '2024-02')).toBe(4)
  })

  it('writes years and months in Portuguese', () => {
    expect(formatDuration(1)).toBe('1 mês')
    expect(formatDuration(12)).toBe('1 ano')
    expect(formatDuration(26)).toBe('2 anos e 2 meses')
  })
})

describe('sortExperiences', () => {
  it('puts current jobs first, then the most recent ones', () => {
    const items = [
      { id: 'a', startDate: '2018-01', endDate: '2020-01' },
      { id: 'b', startDate: '2023-01', endDate: null },
      { id: 'c', startDate: '2020-02', endDate: '2022-12' },
      { id: 'd', startDate: '2024-06', endDate: null },
    ]
    expect(sortExperiences(items).map((item) => item.id)).toEqual(['d', 'b', 'c', 'a'])
  })
})

describe('parseLines', () => {
  it('drops empty lines and bullet markers pasted from a resume', () => {
    expect(
      parseLines('• Liderei a migração\n\n- Reduzi custos em 30%\n1. Mentorei 3 devs\n  '),
    ).toEqual(['Liderei a migração', 'Reduzi custos em 30%', 'Mentorei 3 devs'])
  })
})

describe('displayUrl', () => {
  it('drops the protocol, "www." and the trailing slash', () => {
    expect(displayUrl('https://www.linkedin.com/in/fulano/')).toBe('linkedin.com/in/fulano')
  })
})

describe('groupSkills', () => {
  it('groups by category in the catalog order, the strongest level first', () => {
    expect(
      groupSkills([
        { skill: 'python', level: 'learning' },
        { skill: 'postgresql', level: 'experienced' },
        { skill: 'typescript', level: 'experienced' },
        { skill: 'nodejs', level: 'experienced' },
      ]),
    ).toEqual([
      {
        category: 'language',
        skills: [
          { skill: 'typescript', level: 'experienced' },
          { skill: 'python', level: 'learning' },
        ],
      },
      { category: 'backend', skills: [{ skill: 'nodejs', level: 'experienced' }] },
      { category: 'database', skills: [{ skill: 'postgresql', level: 'experienced' }] },
    ])
  })
})

describe('phone', () => {
  it('reads the saved phone back without the country code', () => {
    expect(nationalPhoneDigits('+55 11 934723219')).toBe('11934723219')
    expect(nationalPhoneDigits('(11) 93472-3219')).toBe('11934723219')
    expect(nationalPhoneDigits(null)).toBe('')
  })

  it('masks while typing, mobile and landline', () => {
    expect(formatNationalPhone('1')).toBe('(1')
    expect(formatNationalPhone('1193')).toBe('(11) 93')
    expect(formatNationalPhone('119347')).toBe('(11) 9347')
    expect(formatNationalPhone('1234567890')).toBe('(12) 3456-7890')
    expect(formatNationalPhone('11934723219')).toBe('(11) 93472-3219')
    expect(formatNationalPhone('119347232199')).toBe('(11) 93472-3219')
  })

  it('saves in the international format, refusing incomplete numbers', () => {
    expect(toInternationalPhone('(11) 93472-3219')).toBe('+55 11 93472-3219')
    expect(toInternationalPhone('(12) 3456-7890')).toBe('+55 12 3456-7890')
    expect(toInternationalPhone('')).toBeNull()
    expect(toInternationalPhone('(11) 9347')).toBeUndefined()
  })
})
