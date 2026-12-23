import { describe, expect, it } from 'vitest'
import { belongsToJob, type LanguageChoice, languageFor } from './job-resume-state'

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

describe('belongsToJob', () => {
  it('shows a generation (progress, error) only on its own job', () => {
    expect(belongsToJob({ jobId: A }, A)).toBe(true)
    expect(belongsToJob({ jobId: A }, B)).toBe(false)
    expect(belongsToJob(undefined, A)).toBe(false)
  })

  it('opens the finished resume only while its job is still on screen', () => {
    expect(belongsToJob({ jobId: A }, A)).toBe(true)
    expect(belongsToJob({ jobId: A }, B)).toBe(false)
    expect(belongsToJob({ jobId: null }, A)).toBe(false)
  })
})
