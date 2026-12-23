import { type Profile, profileContactSchema, skillCatalog } from '@rumo/contracts'
import { describe, expect, it } from 'vitest'
import {
  type AiResume,
  aiResumeSchema,
  assembleResume,
  MAX_SKILLS,
  resumeSkills,
} from './assemble.js'

const NOW = new Date('2026-12-22T12:00:00Z')
const CURRENT = '0193a0c0-0000-7000-8000-000000000001'
const OLD = '0193a0c0-0000-7000-8000-000000000002'
const PROJECT = '0193a0c0-0000-7000-8000-000000000003'
const SCHOOL = '0193a0c0-0000-7000-8000-000000000004'
const ENGLISH = '0193a0c0-0000-7000-8000-000000000005'

const profile: Profile = {
  fullName: 'Pessoa Teste',
  headline: 'Desenvolvedor Back-end Pleno · Node.js e TypeScript',
  location: 'São Paulo, SP, Brasil',
  contact: profileContactSchema.parse({ email: 'pessoa@example.com' }),
  about: 'Desenvolvo APIs há 6 anos.',
  experiences: [
    {
      id: OLD,
      title: 'Desenvolvedor Júnior',
      company: 'Empresa Antiga',
      location: null,
      workMode: 'onsite',
      startDate: '2019-02',
      endDate: '2021-01',
      description: 'Manutenção de sistemas PHP.',
      highlights: [],
      skills: ['php'],
    },
    {
      id: CURRENT,
      title: 'Desenvolvedor Back-end Pleno',
      company: 'Empresa Atual',
      location: 'São Paulo',
      workMode: 'remote',
      startDate: '2021-02',
      endDate: null,
      description: null,
      highlights: [
        'Reduzi em 40% o tempo de resposta da API com Redis',
        'Criei a integração de pagamentos usada por 1.000 lojas',
        'Participei das cerimônias do time',
      ],
      skills: ['nodejs', 'typescript', 'redis', 'postgresql'],
    },
  ],
  education: [
    {
      id: SCHOOL,
      institution: 'Universidade X',
      degree: 'Bacharelado',
      field: 'Ciência da Computação',
      startDate: '2014-02',
      endDate: '2018-12',
      description: null,
    },
  ],
  certifications: [
    {
      id: '0193a0c0-0000-7000-8000-000000000006',
      name: 'AWS CCP',
      issuer: 'AWS',
      issuedAt: '2023-05',
      url: null,
    },
  ],
  projects: [
    {
      id: PROJECT,
      name: 'Rumo',
      description: 'Agregador de vagas em Node.js',
      url: 'https://example.com',
      skills: ['nodejs'],
    },
  ],
  languages: [{ id: ENGLISH, language: 'Inglês', level: 'advanced' }],
  skills: [
    { skill: 'nodejs', level: 'experienced' },
    { skill: 'typescript', level: 'experienced' },
    { skill: 'postgresql', level: 'experienced' },
    { skill: 'kafka', level: 'learning' },
  ],
  targetSeniorities: [],
  locations: [],
  workModes: [],
  targetRoles: [],
  blockedCompanies: [],
  updatedAt: null,
}

const goodAnswer: AiResume = {
  headline: 'Mid-level Backend Developer · Node.js and TypeScript',
  summary:
    'Backend developer with 7 years of experience building APIs. Strong with Node.js and PostgreSQL.',
  experiences: [
    {
      id: CURRENT,
      title: 'Mid-level Backend Developer',
      highlights: [
        { source: 1, text: 'Built the payments integration used by 1,000 stores' },
        { source: 0, text: 'Cut API response time by 40% with Redis' },
      ],
    },
    {
      id: OLD,
      title: 'Junior Developer',
      highlights: [{ source: 0, text: 'Maintained PHP systems.' }],
    },
  ],
  projects: [{ id: PROJECT, description: 'Job aggregator built with Node.js' }],
  notes: ['Destaquei a integração de pagamentos porque a vaga é de fintech.'],
}

const assemble = (answer: AiResume, jobSkills: string[] = []) =>
  assembleResume(profile, answer, { language: 'en', jobSkills, now: NOW })

describe('assembleResume', () => {
  it('keeps a faithful answer and copies the facts from the profile', () => {
    const { content, notes, corrections } = assemble(goodAnswer)

    expect(corrections).toEqual([])
    expect(content.fullName).toBe('Pessoa Teste')
    expect(content.contact.email).toBe('pessoa@example.com')
    expect(content.headline).toBe('Mid-level Backend Developer · Node.js and TypeScript')
    expect(content.experiences.map((entry) => [entry.company, entry.title, entry.endDate])).toEqual(
      [
        ['Empresa Atual', 'Mid-level Backend Developer', null],
        ['Empresa Antiga', 'Junior Developer', '2021-01'],
      ],
    )
    expect(content.experiences[0]?.highlights).toEqual([
      'Built the payments integration used by 1,000 stores',
      'Cut API response time by 40% with Redis',
    ])
    expect(content.education[0]).toMatchObject({
      institution: 'Universidade X',
      degree: "Bachelor's degree",
      field: 'Computer Science',
    })
    expect(content.certifications[0]?.name).toBe('AWS CCP')
    expect(content.languages).toEqual([{ language: 'English', level: 'advanced' }])
    expect(content.projects).toEqual([
      {
        name: 'Rumo',
        description: 'Job aggregator built with Node.js',
        url: 'https://example.com',
      },
    ])
    expect(notes).toHaveLength(1)
  })

  it('puts the original back when a bullet invents a number or a technology', () => {
    const { content, corrections } = assemble({
      ...goodAnswer,
      experiences: [
        {
          id: CURRENT,
          title: 'Mid-level Backend Developer',
          highlights: [
            { source: 0, text: 'Cut API response time by 70% with Redis' },
            { source: 1, text: 'Built a Kafka-based payments integration used by 1,000 stores' },
          ],
        },
      ],
    })

    expect(content.experiences[0]?.highlights).toEqual([
      'Reduzi em 40% o tempo de resposta da API com Redis',
      'Criei a integração de pagamentos usada por 1.000 lojas',
    ])
    expect(corrections).toEqual([
      expect.objectContaining({ section: 'experience', reason: 'number', term: '70' }),
      expect.objectContaining({ section: 'experience', reason: 'technology', term: 'Kafka' }),
    ])
  })

  it('never promotes a title or the headline', () => {
    const { content, corrections } = assemble({
      ...goodAnswer,
      headline: 'Senior Backend Engineer · Node.js and TypeScript',
      experiences: [{ id: CURRENT, title: 'Senior Backend Developer', highlights: [] }],
    })

    expect(content.headline).toBe('Desenvolvedor Back-end Pleno · Node.js e TypeScript')
    expect(content.experiences[0]?.title).toBe('Desenvolvedor Back-end Pleno')
    expect(corrections.map((entry) => [entry.section, entry.reason])).toEqual([
      ['headline', 'seniority'],
      ['experience', 'seniority'],
    ])
  })

  it('drops summary sentences with facts the profile does not have', () => {
    const { content, corrections } = assemble({
      ...goodAnswer,
      summary:
        'Backend developer with 7 years of experience. Led a team of 12 engineers. Expert in Kafka.',
    })

    expect(content.summary).toBe('Backend developer with 7 years of experience.')
    expect(corrections.map((entry) => [entry.reason, entry.term, entry.replacement])).toEqual([
      ['number', '12', null],
      ['technology', 'Kafka', null],
    ])
  })

  it('ignores bullets without a real source, repeated sources and unknown ids', () => {
    const { content } = assemble({
      ...goodAnswer,
      experiences: [
        {
          id: CURRENT,
          title: 'Backend Developer',
          highlights: [
            { source: 9, text: 'Designed the whole platform' },
            { source: 0, text: 'Cut API response time by 40% with Redis' },
            { source: 0, text: 'Improved API latency by 40%' },
          ],
        },
        { id: 'not-an-experience', title: 'CTO', highlights: [] },
      ],
      projects: [{ id: 'unknown', description: 'x' }],
    })

    expect(content.experiences[0]?.highlights).toEqual(['Cut API response time by 40% with Redis'])
    // The experience the AI skipped keeps the profile's text.
    expect(content.experiences[1]).toMatchObject({
      title: 'Desenvolvedor Júnior',
      highlights: ['Manutenção de sistemas PHP.'],
    })
    expect(content.projects).toEqual([])
  })

  it('uses the profile text when the answer is malformed', () => {
    const { content } = assemble(aiResumeSchema.parse({ summary: 42, experiences: 'x' }))

    expect(content.headline).toBe('Desenvolvedor Back-end Pleno · Node.js e TypeScript')
    expect(content.summary).toBeNull()
    expect(content.experiences[0]?.highlights).toEqual(profile.experiences[1]?.highlights)
    expect(content.education[0]?.degree).toBe("Bachelor's degree")
  })
})

describe('assembleResume: facts the AI may not touch', () => {
  it('takes degree, field and language from the profile, whatever the AI answers', () => {
    const answer = aiResumeSchema.parse({
      ...goodAnswer,
      education: [{ id: SCHOOL, degree: "Master's degree", field: 'Artificial Intelligence' }],
      languages: [{ id: ENGLISH, language: 'German' }],
    })
    const { content } = assemble(answer)

    expect(content.education[0]).toMatchObject({
      degree: "Bachelor's degree",
      field: 'Computer Science',
    })
    expect(content.languages).toEqual([{ language: 'English', level: 'advanced' }])
  })

  it('keeps the profile wording in Portuguese, and warns about what it cannot translate', () => {
    const other: Profile = {
      ...profile,
      education: profile.education.map((entry) => ({ ...entry, field: 'Oceanografia' })),
    }
    const inPortuguese = assembleResume(other, goodAnswer, {
      language: 'pt',
      jobSkills: [],
      now: NOW,
    })
    expect(inPortuguese.content.education[0]).toMatchObject({
      degree: 'Bacharelado',
      field: 'Oceanografia',
    })
    expect(inPortuguese.content.languages[0]?.language).toBe('Inglês')
    expect(inPortuguese.notes).toEqual(goodAnswer.notes)

    const inEnglish = assembleResume(other, goodAnswer, {
      language: 'en',
      jobSkills: [],
      now: NOW,
    })
    expect(inEnglish.content.education[0]?.field).toBe('Oceanografia')
    expect(inEnglish.notes[0]).toContain('"Oceanografia"')
  })

  it('does not turn an internship into a job', () => {
    const intern: Profile = {
      ...profile,
      experiences: profile.experiences.map((entry) =>
        entry.id === OLD ? { ...entry, title: 'Estagiário de Desenvolvimento' } : entry,
      ),
    }
    const { content, corrections } = assembleResume(
      intern,
      {
        ...goodAnswer,
        experiences: goodAnswer.experiences.map((entry) =>
          entry.id === OLD ? { ...entry, title: 'Software Developer' } : entry,
        ),
      },
      { language: 'en', jobSkills: [], now: NOW },
    )

    expect(content.experiences[1]?.title).toBe('Estagiário de Desenvolvimento')
    expect(corrections).toEqual([
      expect.objectContaining({ section: 'experience', reason: 'internship' }),
    ])
  })

  it('puts the project description back when it claims a seniority', () => {
    const { content, corrections } = assemble({
      ...goodAnswer,
      projects: [{ id: PROJECT, description: 'Senior tech lead of a Node.js job aggregator' }],
    })

    expect(content.projects[0]?.description).toBe('Agregador de vagas em Node.js')
    expect(corrections).toEqual([
      expect.objectContaining({ section: 'project', reason: 'seniority', term: 'senior' }),
    ])
  })
})

describe('assembleResume: experiences the AI left without text', () => {
  it('uses the highlights of the profile when the AI sends none, and says so', () => {
    const { content, notes } = assemble({
      ...goodAnswer,
      notes: Array.from({ length: 9 }, (_, index) => `Nota ${index}`),
      experiences: [{ id: CURRENT, title: 'Mid-level Backend Developer', highlights: [] }],
    })

    expect(content.experiences[0]?.highlights).toEqual(profile.experiences[1]?.highlights)
    expect(content.experiences[1]?.highlights).toEqual(['Manutenção de sistemas PHP.'])
    // The warnings come first and are never cut by the limit of AI notes.
    expect(notes.slice(0, 2)).toEqual([
      expect.stringContaining('"Desenvolvedor Back-end Pleno" (Empresa Atual)'),
      expect.stringContaining('"Desenvolvedor Júnior" (Empresa Antiga)'),
    ])
    expect(notes).toHaveLength(2 + 6)
  })

  it('warns when the profile has nothing about the experience either', () => {
    const empty: Profile = {
      ...profile,
      experiences: profile.experiences.map((entry) => ({
        ...entry,
        description: null,
        highlights: [],
      })),
    }
    const { content, notes } = assembleResume(
      empty,
      { ...goodAnswer, notes: [] },
      { language: 'en', jobSkills: [], now: NOW },
    )

    expect(content.experiences.map((entry) => entry.highlights)).toEqual([[], []])
    expect(notes).toHaveLength(2)
    expect(notes[0]).toContain('ficou sem itens')
  })
})

describe('assembleResume: seniority in free text', () => {
  it('drops a summary sentence that promotes the user', () => {
    const { content, corrections } = assemble({
      ...goodAnswer,
      summary:
        'Senior Backend Engineer and Tech Lead focused on Node.js APIs. Mid-level developer mentoring junior engineers.',
    })

    expect(content.summary).toBe('Mid-level developer mentoring junior engineers.')
    expect(corrections).toEqual([
      expect.objectContaining({ section: 'summary', reason: 'seniority', term: 'senior' }),
    ])
  })

  it('puts the original bullet back when it claims a higher level', () => {
    const { content, corrections } = assemble({
      ...goodAnswer,
      experiences: [
        {
          id: CURRENT,
          title: 'Mid-level Backend Developer',
          highlights: [
            { source: 0, text: 'As a senior engineer, cut API response time by 40% with Redis' },
            { source: 1, text: 'Built the payments integration used by 1,000 stores' },
          ],
        },
      ],
    })

    expect(content.experiences[0]?.highlights).toEqual([
      'Reduzi em 40% o tempo de resposta da API com Redis',
      'Built the payments integration used by 1,000 stores',
    ])
    expect(corrections).toEqual([
      expect.objectContaining({ section: 'experience', reason: 'seniority', term: 'senior' }),
    ])
  })
})

describe('assembleResume: technologies the user is only studying', () => {
  const studying: Profile = {
    ...profile,
    about: 'Atualmente estudando Kafka.',
    skills: [
      { skill: 'nodejs', level: 'experienced' },
      { skill: 'kafka', level: 'learning' },
    ],
  }

  it('never claims experience with them, even when the about text mentions them', () => {
    const { content, corrections } = assembleResume(
      studying,
      { ...goodAnswer, summary: 'Experienced in Kafka and Node.js. Builds Node.js APIs.' },
      { language: 'en', jobSkills: [], now: NOW },
    )

    expect(content.summary).toBe('Builds Node.js APIs.')
    expect(corrections).toEqual([
      expect.objectContaining({ section: 'summary', reason: 'technology', term: 'Kafka' }),
    ])
  })

  it('never claims them when only the about text mentions them (not in the skills)', () => {
    const { content, corrections } = assembleResume(
      { ...studying, skills: [{ skill: 'nodejs', level: 'experienced' }] },
      { ...goodAnswer, summary: 'Builds Node.js APIs. Experienced with Kafka.' },
      { language: 'en', jobSkills: [], now: NOW },
    )

    expect(content.summary).toBe('Builds Node.js APIs.')
    expect(corrections).toEqual([
      expect.objectContaining({ section: 'summary', reason: 'technology', term: 'Kafka' }),
    ])
  })

  it('still allows them when a job of the profile used them', () => {
    const usedAtWork: Profile = {
      ...studying,
      experiences: studying.experiences.map((entry) =>
        entry.id === CURRENT ? { ...entry, skills: [...entry.skills, 'kafka'] } : entry,
      ),
    }
    const { content, corrections } = assembleResume(
      usedAtWork,
      { ...goodAnswer, summary: 'Builds Node.js APIs with Kafka.' },
      { language: 'en', jobSkills: [], now: NOW },
    )

    expect(content.summary).toBe('Builds Node.js APIs with Kafka.')
    expect(corrections).toEqual([])
  })
})

describe('resumeSkills', () => {
  it('lists only experienced technologies, the ones the job asks for first', () => {
    expect(resumeSkills(profile, ['postgresql', 'kafka', 'nodejs'])).toEqual([
      'postgresql',
      'nodejs',
      'typescript',
    ])
  })

  it('puts the technologies of the most recent job before the rest of the profile', () => {
    const withMore: Profile = {
      ...profile,
      skills: [
        { skill: 'php', level: 'experienced' },
        { skill: 'docker', level: 'experienced' },
        ...profile.skills,
      ],
    }
    // php is from the old job, docker from no job: both after the current job's technologies.
    expect(resumeSkills(withMore, [])).toEqual([
      'nodejs',
      'typescript',
      'postgresql',
      'php',
      'docker',
    ])
  })

  it(`lists at most ${MAX_SKILLS}, never dropping the ones the job asks for`, () => {
    const all = skillCatalog.map((entry) => entry.slug)
    const many: Profile = {
      ...profile,
      skills: all.map((skill) => ({ skill, level: 'experienced' as const })),
    }
    const asked = all.slice(-3)
    const skills = resumeSkills(many, asked)
    expect(skills).toHaveLength(MAX_SKILLS)
    expect(skills.slice(0, 3)).toEqual(asked)
  })
})
