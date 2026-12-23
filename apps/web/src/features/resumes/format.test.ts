import { describe, expect, it } from 'vitest'
import {
  correctionReason,
  formatCost,
  formatResumeMonth,
  formatResumePeriod,
  resumeErrorAction,
  resumeErrorMessage,
} from './format'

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

describe('formatCost', () => {
  it('keeps small costs readable', () => {
    expect(formatCost(0.00185)).toBe('US$\u00a00,0019')
    expect(formatCost(0.1)).toBe('US$\u00a00,10')
  })
})

describe('corrections and errors', () => {
  it('explains each kind of correction', () => {
    const base = { section: 'experience' as const, rejected: 'x', replacement: 'y' }
    expect(correctionReason({ ...base, reason: 'number', term: '70%' })).toContain('70%')
    expect(correctionReason({ ...base, reason: 'technology', term: 'Kafka' })).toContain('Kafka')
    expect(correctionReason({ ...base, reason: 'seniority', term: 'senior' })).toContain('sênior')
    expect(correctionReason({ ...base, reason: 'internship', term: 'x' })).toContain('estágio')
  })

  it('explains that a resume for the job is already being generated', () => {
    expect(resumeErrorMessage({ code: 'RESUME_IN_PROGRESS' })).toContain('sendo gerado')
  })

  it('points to the screen that fixes the error', () => {
    expect(resumeErrorAction({ code: 'AI_NOT_CONNECTED' })?.href).toBe('/settings')
    expect(resumeErrorAction({ code: 'PROFILE_INCOMPLETE' })?.href).toBe('/profile')
    expect(resumeErrorAction({ code: 'AI_QUOTA_EXCEEDED' })).toBeNull()
    expect(resumeErrorMessage({ code: 'AI_QUOTA_EXCEEDED' })).toContain('créditos')
  })
})
