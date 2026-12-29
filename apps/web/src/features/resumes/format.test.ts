import { describe, expect, it } from 'vitest'
import {
  correctionReason,
  formatCost,
  resumeErrorAction,
  resumeErrorMessage,
  warningReason,
} from './format'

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

  it('asks about what the profile does not confirm', () => {
    const base = { section: 'summary' as const, text: 'x' }
    expect(warningReason({ ...base, reason: 'number', term: '40' })).toBe(
      'o número 40 não está no seu Perfil. Confere?',
    )
    expect(warningReason({ ...base, reason: 'fact', term: 'Acme' })).toContain('“Acme”')
  })
})
