import { describe, expect, it } from 'vitest'
import { belongsToJob, jobGeneration, type LanguageChoice, languageFor } from './job-resume-state'

const A = '0193a0c0-0000-7000-8000-00000000000a'
const B = '0193a0c0-0000-7000-8000-00000000000b'

describe('languageFor', () => {
  it('starts with the language detected in the job', () => {
    expect(languageFor(null, A, 'pt')).toBe('pt')
  })

  it('keeps the user pick for the job it was made on', () => {
    const choice: LanguageChoice = { jobId: A, language: 'en' }
    expect(languageFor(choice, A, 'pt')).toBe('en')
  })

  it('does not carry the pick to another job (A in Portuguese → B in English → back to A)', () => {
    // On B (English) the user keeps English; back on A, A's own language comes back.
    const pickedOnB: LanguageChoice = { jobId: B, language: 'en' }
    expect(languageFor(pickedOnB, A, 'pt')).toBe('pt')
    // A pick of Portuguese on A doesn't change B either.
    const pickedOnA: LanguageChoice = { jobId: A, language: 'pt' }
    expect(languageFor(pickedOnA, B, 'en')).toBe('en')
  })
})

describe('jobGeneration', () => {
  const running = (jobId: string) => ({ jobId, pending: true, error: null })
  const failed = (jobId: string, error: string) => ({ jobId, pending: false, error })
  const done = (jobId: string) => ({ jobId, pending: false, error: null })

  it('has nothing to show before the first generation', () => {
    expect(jobGeneration([], A)).toEqual({ pending: false, error: null })
  })

  it('keeps A busy after generating for B (A → B → back to A)', () => {
    const attempts = [running(A), running(B)]
    expect(jobGeneration(attempts, A).pending).toBe(true)
    expect(jobGeneration([running(A), done(B)], A).pending).toBe(true)
    expect(jobGeneration([running(A), done(B)], B).pending).toBe(false)
  })

  it('shows the error of the latest attempt, only on its own job', () => {
    expect(jobGeneration([failed(A, 'x'), done(B)], A).error).toBe('x')
    expect(jobGeneration([failed(A, 'x')], B).error).toBeNull()
    expect(jobGeneration([failed(A, 'x'), done(A)], A).error).toBeNull()
    expect(jobGeneration([failed(A, 'x'), running(A)], A)).toEqual({ pending: true, error: null })
  })

  it('ignores requests without a job (a resume whose job was deleted)', () => {
    expect(jobGeneration([{ jobId: null, pending: true, error: null }], null).pending).toBe(false)
  })
})

describe('belongsToJob', () => {
  it('opens the finished resume only while its job is still on screen', () => {
    expect(belongsToJob({ jobId: A }, A)).toBe(true)
    expect(belongsToJob({ jobId: A }, B)).toBe(false)
    expect(belongsToJob({ jobId: null }, A)).toBe(false)
    expect(belongsToJob(undefined, A)).toBe(false)
  })
})
