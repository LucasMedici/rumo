import { describe, expect, it } from 'vitest'
import { updateAiConnectionSchema } from './ai.ts'
import { detectLanguage, generateResumeSchema } from './resumes.ts'

describe('detectLanguage', () => {
  it('recognizes English job descriptions', () => {
    expect(
      detectLanguage(
        'We are looking for a Senior Backend Engineer to join our team. You will work with Node.js and AWS.',
      ),
    ).toBe('en')
  })

  it('recognizes Portuguese job descriptions', () => {
    expect(
      detectLanguage(
        'Estamos em busca de uma pessoa desenvolvedora back-end para atuar com Node.js. Requisitos: experiência com APIs REST e conhecimento em AWS.',
      ),
    ).toBe('pt')
  })

  it('goes by the body when the title is in the other language', () => {
    expect(
      detectLanguage(
        'Backend Developer. Você vai trabalhar no time de pagamentos, com foco em desenvolvimento de serviços para a empresa.',
      ),
    ).toBe('pt')
  })

  it('falls back to Portuguese when it cannot tell', () => {
    expect(detectLanguage('')).toBe('pt')
    expect(detectLanguage('Node.js · TypeScript · AWS')).toBe('pt')
  })
})

describe('generateResumeSchema', () => {
  it('accepts only the supported languages', () => {
    const jobId = '0193a0c0-0000-7000-8000-000000000001'
    expect(generateResumeSchema.safeParse({ jobId, language: 'en' }).success).toBe(true)
    expect(generateResumeSchema.safeParse({ jobId, language: 'es' }).success).toBe(false)
  })
})

describe('updateAiConnectionSchema', () => {
  it('takes the model, the prices or both', () => {
    expect(updateAiConnectionSchema.safeParse({ model: 'gpt-6-luna' }).success).toBe(true)
    expect(updateAiConnectionSchema.safeParse({ inputPrice: 0.1, outputPrice: 0.5 }).success).toBe(
      true,
    )
    expect(updateAiConnectionSchema.safeParse({ inputPrice: null }).success).toBe(true)
  })

  it('rejects an empty update and negative prices', () => {
    expect(updateAiConnectionSchema.safeParse({}).success).toBe(false)
    expect(updateAiConnectionSchema.safeParse({ inputPrice: -1 }).success).toBe(false)
  })
})
