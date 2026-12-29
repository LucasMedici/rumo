import { type JobDetail, type Profile, profileContactSchema } from '@rumo/contracts'
import { describe, expect, it, vi } from 'vitest'
import type { Prisma } from '../../infra/prisma.js'
import { NotFoundError } from '../../shared/errors.js'
import { AiInvalidOutputError } from '../ai/ai.errors.js'
import type { AiConnectionsService } from '../ai/ai-connections.service.js'
import { ProfileIncompleteError, ResumeInProgressError } from './resumes.errors.js'
import { ResumesService } from './resumes.service.js'

const USER_ID = '7b0c5a1e-3f2d-4c8b-9a6e-1d2f3a4b5c6d'
const JOB_ID = '0193a0c0-0000-7000-8000-0000000000aa'
const EXPERIENCE_ID = '0193a0c0-0000-7000-8000-000000000001'
const NOW = new Date('2026-12-22T12:00:00Z')

const profile: Profile = {
  fullName: 'Pessoa Teste',
  headline: 'Desenvolvedora Back-end',
  location: null,
  contact: profileContactSchema.parse({}),
  about: null,
  experiences: [
    {
      id: EXPERIENCE_ID,
      title: 'Desenvolvedora Back-end',
      company: 'Empresa',
      location: null,
      workMode: null,
      startDate: '2022-01',
      endDate: null,
      description: null,
      highlights: ['Criei APIs em Node.js'],
      skills: ['nodejs'],
    },
  ],
  education: [],
  certifications: [],
  projects: [],
  languages: [],
  skills: [{ skill: 'nodejs', level: 'experienced' }],
  targetSeniorities: [],
  locations: [],
  workModes: [],
  targetRoles: [],
  blockedCompanies: [],
  updatedAt: null,
}

const job = {
  id: JOB_ID,
  title: 'Backend Engineer',
  company: { id: '0193a0c0-0000-7000-8000-0000000000bb', name: 'Acme' },
  skills: ['nodejs'],
  description: 'We are hiring a backend engineer to work with Node.js.',
} as unknown as JobDetail

const answer = {
  headline: 'Backend Developer',
  summary: 'Backend developer building Node.js APIs.',
  experiences: [
    {
      id: EXPERIENCE_ID,
      title: 'Backend Developer',
      highlights: [{ source: 0, text: 'Built Node.js APIs' }],
    },
  ],
  projects: [],
  education: [],
  languages: [],
  notes: ['Destaquei Node.js, que a vaga pede.'],
}

function setup({ profileData = profile, output = answer as unknown } = {}) {
  const generate = vi.fn(async () => ({
    output,
    usage: { inputTokens: 3_000, outputTokens: 900 },
    provider: 'openai' as const,
    model: 'gpt-6-luna',
    costUsd: 0.00075,
  }))
  const create = vi.fn(async ({ data }: { data: Record<string, unknown> }) => ({
    id: '0193a0c0-0000-7000-8000-0000000000cc',
    createdAt: NOW,
    ...data,
  }))
  const db = {
    resume: {
      create,
      findFirst: vi.fn(async () => null),
      deleteMany: vi.fn(async () => ({ count: 0 })),
    },
  }
  const service = new ResumesService({
    prisma: db as unknown as Prisma,
    profile: { get: vi.fn(async () => profileData) },
    users: { nameOf: vi.fn(async () => 'Nome da Conta') },
    jobs: { getForUser: vi.fn(async () => job) },
    ai: { generate } as unknown as Pick<AiConnectionsService, 'generate'>,
    now: () => NOW,
  })
  return { service, generate, create, db }
}

describe('ResumesService.generate', () => {
  it('generates in the chosen language, checks the answer and saves a version', async () => {
    const { service, generate, create } = setup()

    const resume = await service.generate(USER_ID, { jobId: JOB_ID, language: 'en' })

    const request = (generate.mock.calls[0] as unknown as [string, { instructions: string }])[1]
    expect(request.instructions).toContain('in English')
    expect(resume).toMatchObject({
      jobId: JOB_ID,
      jobTitle: 'Backend Engineer',
      companyName: 'Acme',
      language: 'en',
      model: 'gpt-6-luna',
      inputTokens: 3_000,
      outputTokens: 900,
      costUsd: 0.00075,
      notes: ['Destaquei Node.js, que a vaga pede.'],
      corrections: [],
    })
    expect(resume.content.fullName).toBe('Pessoa Teste')
    expect(resume.content.experiences[0]?.highlights).toEqual(['Built Node.js APIs'])
    expect(create.mock.calls[0]?.[0].data).toMatchObject({ userId: USER_ID, jobId: JOB_ID })
  })

  it('uses the account name when the profile has none', async () => {
    const { service, generate } = setup({ profileData: { ...profile, fullName: null } })
    const resume = await service.generate(USER_ID, { jobId: JOB_ID, language: 'pt' })
    expect(resume.content.fullName).toBe('Nome da Conta')
    // The name is put in by Rumo: it never goes to the AI.
    expect(JSON.stringify(generate.mock.calls)).not.toContain('Nome da Conta')
  })

  it('needs at least one experience (and does not spend tokens without it)', async () => {
    const { service, generate } = setup({ profileData: { ...profile, experiences: [] } })
    await expect(service.generate(USER_ID, { jobId: JOB_ID, language: 'pt' })).rejects.toThrow(
      ProfileIncompleteError,
    )
    expect(generate).not.toHaveBeenCalled()
  })

  it('refuses an answer that is not an object', async () => {
    const { service, create } = setup({ output: ['nope'] })
    await expect(service.generate(USER_ID, { jobId: JOB_ID, language: 'pt' })).rejects.toThrow(
      AiInvalidOutputError,
    )
    expect(create).not.toHaveBeenCalled()
  })

  it('refuses a second generation for the same job while one runs (charged only once)', async () => {
    const { service, generate } = setup()
    const input = { jobId: JOB_ID, language: 'pt' as const }

    const first = service.generate(USER_ID, input)
    await expect(service.generate(USER_ID, input)).rejects.toThrow(ResumeInProgressError)
    // Another user (or another job) is not held back.
    await service.generate('another-user', input)
    await first
    expect(generate).toHaveBeenCalledTimes(2)

    // Once it finishes, a new version can be asked for.
    await service.generate(USER_ID, input)
    expect(generate).toHaveBeenCalledTimes(3)
  })

  it('keeps the paid resume when the job is deleted while the AI works', async () => {
    const { service, generate, create } = setup()
    create.mockRejectedValueOnce(Object.assign(new Error('FK'), { code: 'P2003' }))

    const resume = await service.generate(USER_ID, { jobId: JOB_ID, language: 'pt' })

    expect(resume.jobId).toBeNull()
    expect(create).toHaveBeenCalledTimes(2)
    // Saved again without a second (charged) AI call.
    expect(generate).toHaveBeenCalledTimes(1)
  })

  it('does not hide other failures while saving', async () => {
    const { service, create } = setup()
    create.mockRejectedValueOnce(new Error('database down'))
    await expect(service.generate(USER_ID, { jobId: JOB_ID, language: 'pt' })).rejects.toThrow(
      'database down',
    )
    expect(create).toHaveBeenCalledTimes(1)
  })

  it('can be tried again after a failure', async () => {
    const { service, generate } = setup()
    generate.mockRejectedValueOnce(new Error('AI down'))
    const input = { jobId: JOB_ID, language: 'pt' as const }

    await expect(service.generate(USER_ID, input)).rejects.toThrow('AI down')
    await expect(service.generate(USER_ID, input)).resolves.toMatchObject({ jobId: JOB_ID })
  })
})

describe('ResumesService read and remove', () => {
  it('only finds the user own resumes', async () => {
    const { service, db } = setup()
    await expect(service.get(USER_ID, 'x')).rejects.toThrow(NotFoundError)
    expect(db.resume.findFirst).toHaveBeenCalledWith({ where: { id: 'x', userId: USER_ID } })
    await expect(service.remove(USER_ID, 'x')).rejects.toThrow(NotFoundError)
    expect(db.resume.deleteMany).toHaveBeenCalledWith({ where: { id: 'x', userId: USER_ID } })
  })
})
