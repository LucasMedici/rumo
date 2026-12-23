import { type Profile, profileContactSchema } from '@rumo/contracts'
import { describe, expect, it } from 'vitest'
import { RESUME_JSON_SCHEMA, resumeInput, resumeInstructions } from './prompt.js'

const profile: Profile = {
  fullName: 'Pessoa Teste',
  headline: 'Dev',
  location: 'Campinas, SP, Brasil',
  contact: profileContactSchema.parse({ email: 'pessoa@example.com', phone: '+55 11 90000-0000' }),
  about: null,
  experiences: [
    {
      id: '0193a0c0-0000-7000-8000-000000000001',
      title: 'Dev',
      company: 'Empresa',
      location: null,
      workMode: null,
      startDate: '2020-01',
      endDate: null,
      description: '- Mantive a API.\n- Escrevi testes.',
      highlights: ['Migrei o banco'],
      skills: ['nodejs'],
    },
  ],
  education: [],
  certifications: [],
  projects: [],
  languages: [],
  skills: [],
  targetSeniorities: [],
  locations: [],
  workModes: [],
  targetRoles: [],
  blockedCompanies: [],
  updatedAt: null,
}
const job = {
  title: 'Backend',
  company: 'Acme',
  skills: ['nodejs'],
  description: 'x'.repeat(20_000),
}

describe('resume prompt', () => {
  it('never sends the name, contacts or location to the AI', () => {
    const input = resumeInput(profile, job, new Date('2026-12-22'))
    expect(input).not.toContain('Pessoa Teste')
    expect(input).not.toContain('pessoa@example.com')
    expect(input).not.toContain('90000')
    expect(input).not.toContain('Campinas')
  })

  it('numbers the sources (highlights, then description lines) and cuts long descriptions', () => {
    const data = JSON.parse(resumeInput(profile, job, new Date('2026-12-22')))
    expect(data.candidate.experiences[0].sources).toEqual([
      { index: 0, text: 'Migrei o banco' },
      { index: 1, text: 'Mantive a API.' },
      { index: 2, text: 'Escrevi testes.' },
    ])
    expect(data.candidate.yearsOfExperience).toBe(6)
    expect(data.job.description.length).toBe(8_000)
    expect(data.job.technologies).toEqual(['Node.js'])
  })

  it('asks for the job language', () => {
    expect(resumeInstructions('en')).toContain('in English')
    expect(resumeInstructions('pt')).toContain('in Brazilian Portuguese')
  })

  it('does not ask the AI for degrees and languages (they come from the profile)', () => {
    const { properties } = RESUME_JSON_SCHEMA.schema
    expect(properties).not.toHaveProperty('education')
    expect(properties).not.toHaveProperty('languages')
  })

  it('asks for bullets that do not repeat each other', () => {
    expect(resumeInstructions('pt')).toContain('Each bullet must say something the other bullets')
  })

  it('has a strict schema: every object lists all its fields as required', () => {
    const objects: Record<string, unknown>[] = []
    const walk = (node: unknown) => {
      if (!node || typeof node !== 'object') return
      const record = node as Record<string, unknown>
      if (record.type === 'object') objects.push(record)
      for (const value of Object.values(record)) walk(value)
    }
    walk(RESUME_JSON_SCHEMA.schema)
    expect(objects).toHaveLength(4)
    for (const object of objects) {
      expect(object.additionalProperties).toBe(false)
      expect(object.required).toEqual(Object.keys(object.properties as object))
    }
  })
})
