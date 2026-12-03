import type { CompanyBoard } from '@rumo/contracts'
import { describe, expect, it, vi } from 'vitest'
import { buildTestApp } from '../../../test/helpers.js'
import type { TokenVerifier } from '../../infra/auth/token-verifier.js'
import type { UsersService } from '../identity/users.service.js'
import type { CompanyBoardsService } from './company-boards.service.js'

const USER_ID = '7b0c5a1e-3f2d-4c8b-9a6e-1d2f3a4b5c6d'
const AUTH = { authorization: 'Bearer good-token' }
const verifier: TokenVerifier = {
  verify: async () => ({ userId: USER_ID, email: 'me@example.com', name: null, avatarUrl: null }),
}
const board: CompanyBoard = {
  id: '019abc12-0000-7000-8000-00000000b0a1',
  boardId: 'greenhouse:acme',
  provider: 'greenhouse',
  slug: 'acme',
  name: 'Acme',
  countryCode: null,
  origin: 'hacker_news',
  status: 'active',
  openJobs: 2,
  matchingJobs: 1,
  lastCheckedAt: '2026-12-03T12:00:00.000Z',
  url: 'https://job-boards.greenhouse.io/acme',
}

describe('company boards routes', () => {
  it('requires authentication', async () => {
    const response = await buildTestApp().inject({ method: 'GET', url: '/company-boards' })
    expect(response.statusCode).toBe(401)
  })

  it('GET /company-boards lists the user companies', async () => {
    const companyBoardsService = { list: vi.fn(async () => ({ items: [board] })) }
    const app = buildTestApp({
      tokenVerifier: verifier,
      companyBoardsService: companyBoardsService as unknown as CompanyBoardsService,
      usersService: {
        syncFromIdentity: vi.fn(async () => ({}) as never),
      } as unknown as UsersService,
    })

    const response = await app.inject({ method: 'GET', url: '/company-boards', headers: AUTH })

    expect(response.json()).toEqual({ items: [board] })
    expect(companyBoardsService.list).toHaveBeenCalledWith(USER_ID)
  })
})
