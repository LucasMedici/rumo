import { describe, expect, it, vi } from 'vitest'
import type { Prisma } from '../../infra/prisma.js'
import { ProfileService } from './profile.service.js'

const USER_ID = '7b0c5a1e-3f2d-4c8b-9a6e-1d2f3a4b5c6d'
const NOW = new Date('2026-12-02T12:00:00Z')

function setup({ profile = null as Record<string, unknown> | null, skills = [] as object[] } = {}) {
  const db = {
    userProfile: {
      findUnique: vi.fn(async () => profile),
      upsert: vi.fn(async (_args: unknown) => ({})),
    },
    userSkill: {
      findMany: vi.fn(async () => skills),
      deleteMany: vi.fn(async (_args: unknown) => ({ count: 0 })),
      createMany: vi.fn(async (_args: unknown) => ({ count: 0 })),
    },
    $transaction: vi.fn(),
  }
  db.$transaction.mockImplementation((fn: (tx: typeof db) => unknown) => fn(db))
  return { service: new ProfileService(db as unknown as Prisma), db }
}

describe('ProfileService.blockedCompanies', () => {
  it('normalizes the names like the stored companies, without repeats', async () => {
    const { service } = setup({
      profile: { blockedCompanies: ['Mercor, Inc.', 'mercor', 'Micro1', '  '] },
    })
    expect(await service.blockedCompanies(USER_ID)).toEqual(['mercor', 'micro1'])
  })
})

const EMPTY_CAREER = {
  fullName: null,
  headline: null,
  location: null,
  contact: { email: null, phone: null, linkedinUrl: null, githubUrl: null, websiteUrl: null },
  about: null,
  experiences: [],
  education: [],
  certifications: [],
  projects: [],
  languages: [],
}

const experience = {
  id: '0f8b6c1e-2a4d-4b8e-9c3f-5d6e7f8a9b0c',
  title: 'Engenheiro de Software',
  company: 'Acme',
  location: null,
  workMode: 'remote',
  startDate: '2022-01',
  endDate: null,
  description: null,
  highlights: ['Reduzi o tempo de resposta da API em 40%'],
  skills: ['nodejs'],
}

describe('ProfileService', () => {
  it('returns an empty profile when the user has not filled it in', async () => {
    const { service } = setup()

    expect(await service.get(USER_ID)).toEqual({
      ...EMPTY_CAREER,
      skills: [],
      targetSeniorities: [],
      locations: [],
      workModes: [],
      targetRoles: [],
      blockedCompanies: [],
      updatedAt: null,
    })
  })

  it('returns the technologies, ignoring ones no longer in the catalog', async () => {
    const { service } = setup({
      profile: {
        ...EMPTY_CAREER,
        contact: {},
        targetSeniorities: ['mid'],
        locations: ['brazil'],
        workModes: ['remote'],
        targetRoles: ['Backend'],
        blockedCompanies: ['Mercor, Inc.'],
        updatedAt: NOW,
      },
      skills: [
        { skill: 'nodejs', level: 'experienced' },
        { skill: 'cobol', level: 'learning' },
        { skill: 'rust', level: 'want_to_learn' },
      ],
    })

    expect(await service.get(USER_ID)).toEqual({
      ...EMPTY_CAREER,
      skills: [
        { skill: 'nodejs', level: 'experienced' },
        { skill: 'rust', level: 'want_to_learn' },
      ],
      targetSeniorities: ['mid'],
      locations: ['brazil'],
      workModes: ['remote'],
      targetRoles: ['Backend'],
      blockedCompanies: ['Mercor, Inc.'],
      updatedAt: NOW.toISOString(),
    })
  })

  it('returns the career lists, skipping items that no longer pass the contract', async () => {
    const { service } = setup({
      profile: {
        ...EMPTY_CAREER,
        headline: 'Backend · Node.js',
        contact: { linkedinUrl: 'https://www.linkedin.com/in/fulano' },
        experiences: [experience, { ...experience, id: 'not-a-uuid' }],
        updatedAt: NOW,
      },
    })

    const profile = await service.get(USER_ID)

    expect(profile.headline).toBe('Backend · Node.js')
    expect(profile.contact.linkedinUrl).toBe('https://www.linkedin.com/in/fulano')
    expect(profile.contact.email).toBeNull()
    expect(profile.experiences).toEqual([experience])
  })

  it('saves the technologies and preferences, replacing the technologies', async () => {
    const { service, db } = setup()

    await service.update(USER_ID, {
      skills: [{ skill: 'nodejs', level: 'experienced' }],
      targetSeniorities: ['mid'],
      locations: ['brazil', 'remote_international'],
      workModes: [],
      targetRoles: ['FDE'],
      blockedCompanies: ['Micro1'],
    })

    expect(db.userProfile.upsert).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: USER_ID } }),
    )
    expect(db.userSkill.deleteMany).toHaveBeenCalledWith({ where: { userId: USER_ID } })
    expect(db.userSkill.createMany).toHaveBeenCalledWith({
      data: [{ userId: USER_ID, skill: 'nodejs', level: 'experienced' }],
    })
  })

  it('saves only the section sent, keeping the technologies', async () => {
    const { service, db } = setup()

    await service.update(USER_ID, { experiences: [experience] } as never)

    expect(db.userProfile.upsert).toHaveBeenCalledWith({
      where: { userId: USER_ID },
      create: { userId: USER_ID, experiences: [experience] },
      update: { experiences: [experience], updatedAt: expect.any(Date) },
    })
    expect(db.userSkill.deleteMany).not.toHaveBeenCalled()
  })
})
