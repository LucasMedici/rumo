import { describe, expect, it, vi } from 'vitest'
import { buildTestApp } from '../../../test/helpers.js'
import type { TokenVerifier } from '../../infra/auth/token-verifier.js'
import { AiNotConnectedError } from '../ai/ai.errors.js'
import type { UsersService } from '../identity/users.service.js'
import type { ResumesService } from './resumes.service.js'

const USER_ID = '7b0c5a1e-3f2d-4c8b-9a6e-1d2f3a4b5c6d'
const JOB_ID = '0193a0c0-0000-7000-8000-0000000000aa'
const RESUME_ID = '0193a0c0-0000-7000-8000-0000000000cc'
const AUTH = { authorization: 'Bearer good-token' }
const verifier: TokenVerifier = {
  verify: async () => ({ userId: USER_ID, email: 'me@example.com', name: null, avatarUrl: null }),
}

const summary = {
  id: RESUME_ID,
  jobId: JOB_ID,
  jobTitle: 'Backend Engineer',
  companyName: 'Acme',
  language: 'en' as const,
  provider: 'openai' as const,
  model: 'gpt-6-luna',
  inputTokens: 3_000,
  outputTokens: 900,
  costUsd: null,
  createdAt: '2026-12-22T12:00:00.000Z',
}
const resume = {
  ...summary,
  content: {
    fullName: null,
    headline: null,
    location: null,
    contact: { email: null, phone: null, linkedinUrl: null, githubUrl: null, websiteUrl: null },
    summary: null,
    experiences: [],
    skills: [],
    projects: [],
    education: [],
    certifications: [],
    languages: [],
  },
  notes: [],
  corrections: [],
}

function setup() {
  const service = {
    generate: vi.fn(async () => resume),
    list: vi.fn(async () => ({ items: [summary] })),
    get: vi.fn(async () => resume),
    remove: vi.fn(async () => {}),
  }
  const usersService = { syncFromIdentity: vi.fn(async () => ({}) as never) }
  const app = buildTestApp({
    tokenVerifier: verifier,
    resumesService: service as unknown as ResumesService,
    usersService: usersService as unknown as UsersService,
  })
  return { app, service, usersService }
}

describe('resumes routes', () => {
  it('requires authentication (401 before validating the body)', async () => {
    const { app } = setup()
    const response = await app.inject({ method: 'POST', url: '/resumes', payload: {} })
    expect(response.statusCode).toBe(401)
  })

  it('POST generates a resume (201)', async () => {
    const { app, service, usersService } = setup()
    const response = await app.inject({
      method: 'POST',
      url: '/resumes',
      headers: AUTH,
      payload: { jobId: JOB_ID, language: 'en' },
    })
    expect(response.statusCode).toBe(201)
    expect(response.json()).toEqual(resume)
    expect(usersService.syncFromIdentity).toHaveBeenCalled()
    expect(service.generate).toHaveBeenCalledWith(USER_ID, { jobId: JOB_ID, language: 'en' })
  })

  it('rejects an unsupported language (400)', async () => {
    const { app } = setup()
    const response = await app.inject({
      method: 'POST',
      url: '/resumes',
      headers: AUTH,
      payload: { jobId: JOB_ID, language: 'es' },
    })
    expect(response.statusCode).toBe(400)
  })

  it('says when there is no AI key (409)', async () => {
    const { app, service } = setup()
    service.generate.mockRejectedValueOnce(new AiNotConnectedError())
    const response = await app.inject({
      method: 'POST',
      url: '/resumes',
      headers: AUTH,
      payload: { jobId: JOB_ID, language: 'pt' },
    })
    expect(response.statusCode).toBe(409)
    expect(response.json().error.code).toBe('AI_NOT_CONNECTED')
  })

  it('lists (optionally by job), reads and removes', async () => {
    const { app, service } = setup()
    const listed = await app.inject({
      method: 'GET',
      url: `/resumes?jobId=${JOB_ID}`,
      headers: AUTH,
    })
    expect(listed.json()).toEqual({ items: [summary] })
    expect(service.list).toHaveBeenCalledWith(USER_ID, { jobId: JOB_ID })

    const read = await app.inject({ method: 'GET', url: `/resumes/${RESUME_ID}`, headers: AUTH })
    expect(read.statusCode).toBe(200)

    const removed = await app.inject({
      method: 'DELETE',
      url: `/resumes/${RESUME_ID}`,
      headers: AUTH,
    })
    expect(removed.statusCode).toBe(204)
    expect(service.remove).toHaveBeenCalledWith(USER_ID, RESUME_ID)
  })

  it('limits generation to 10 a minute', async () => {
    const { app } = setup()
    const codes: number[] = []
    for (let attempt = 0; attempt < 11; attempt++) {
      const response = await app.inject({
        method: 'POST',
        url: '/resumes',
        headers: AUTH,
        payload: { jobId: JOB_ID, language: 'pt' },
      })
      codes.push(response.statusCode)
    }
    expect(codes.slice(0, 10).every((code) => code === 201)).toBe(true)
    expect(codes[10]).toBe(429)
  })
})
