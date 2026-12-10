import { describe, expect, it } from 'vitest'
import { experienceSchema, profileContactSchema, updateProfileSchema } from './profile.ts'

const experience = {
  id: '0f8b6c1e-2a4d-4b8e-9c3f-5d6e7f8a9b0c',
  title: 'Engenheiro de Software',
  company: 'Acme',
  location: 'São Paulo, Brasil',
  workMode: 'remote',
  startDate: '2022-01',
  endDate: null,
  description: null,
  highlights: ['Reduzi o tempo de resposta da API em 40%'],
  skills: ['nodejs', 'postgresql'],
}

describe('updateProfileSchema', () => {
  it('accepts a single section (PATCH)', () => {
    const parsed = updateProfileSchema.parse({ experiences: [experience] })
    expect(Object.keys(parsed)).toEqual(['experiences'])
  })

  it('never fills in the fields that were not sent', () => {
    expect(updateProfileSchema.parse({ about: 'Olá' })).toEqual({ about: 'Olá' })
  })

  it('rejects an empty update', () => {
    expect(updateProfileSchema.safeParse({}).success).toBe(false)
  })

  it('rejects repeated ids and repeated languages', () => {
    expect(updateProfileSchema.safeParse({ experiences: [experience, experience] }).success).toBe(
      false,
    )
    const language = (id: string, name: string) => ({ id, language: name, level: 'fluent' })
    expect(
      updateProfileSchema.safeParse({
        languages: [
          language('0f8b6c1e-2a4d-4b8e-9c3f-5d6e7f8a9b0c', 'Inglês'),
          language('1f8b6c1e-2a4d-4b8e-9c3f-5d6e7f8a9b0c', 'inglês'),
        ],
      }).success,
    ).toBe(false)
  })
})

describe('experienceSchema', () => {
  it('requires the end date after the start date', () => {
    expect(experienceSchema.safeParse({ ...experience, endDate: '2021-12' }).success).toBe(false)
    expect(experienceSchema.safeParse({ ...experience, endDate: '2022-01' }).success).toBe(true)
  })

  it('accepts only YYYY-MM months', () => {
    for (const startDate of ['2022-13', '2022-1', '01/2022']) {
      expect(experienceSchema.safeParse({ ...experience, startDate }).success).toBe(false)
    }
  })

  it('accepts only catalog technologies, each once', () => {
    expect(experienceSchema.safeParse({ ...experience, skills: ['cobol'] }).success).toBe(false)
    expect(
      experienceSchema.safeParse({ ...experience, skills: ['nodejs', 'nodejs'] }).success,
    ).toBe(false)
  })
})

describe('profileContactSchema', () => {
  it('fills missing fields with null (a saved contact may be "{}")', () => {
    expect(profileContactSchema.parse({})).toEqual({
      email: null,
      phone: null,
      linkedinUrl: null,
      githubUrl: null,
      websiteUrl: null,
    })
  })

  it('accepts only http(s) links', () => {
    expect(profileContactSchema.safeParse({ linkedinUrl: 'javascript:alert(1)' }).success).toBe(
      false,
    )
    expect(
      profileContactSchema.safeParse({ linkedinUrl: 'https://www.linkedin.com/in/fulano' }).success,
    ).toBe(true)
  })
})
