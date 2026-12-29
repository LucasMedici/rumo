import { describe, expect, it } from 'vitest'
import { displayUrl, formatResumeMonth, formatResumePeriod } from './resume-format.ts'

describe('resume dates', () => {
  it('follows the resume language', () => {
    expect(formatResumeMonth('2024-03', 'en')).toBe('Mar 2024')
    expect(formatResumeMonth('2024-03', 'pt')).toBe('mar. de 2024')
  })

  it('shows current jobs as "until now"', () => {
    expect(formatResumePeriod('2021-02', null, 'en', { current: true })).toBe('Feb 2021 – Present')
    expect(formatResumePeriod('2021-02', null, 'pt', { current: true })).toBe(
      'fev. de 2021 – o momento',
    )
    expect(formatResumePeriod(null, '2018-12', 'en')).toBe('Dec 2018')
    expect(formatResumePeriod(null, null, 'en')).toBeNull()
  })
})

describe('displayUrl', () => {
  it('drops what everyone knows', () => {
    expect(displayUrl('https://www.linkedin.com/in/fulano/')).toBe('linkedin.com/in/fulano')
  })
})
