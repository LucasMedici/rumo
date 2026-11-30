import { errorResponseSchema, type Search } from '@rumo/contracts'
import { describe, expect, it, vi } from 'vitest'
import { buildTestApp } from '../../../test/helpers.js'
import type { AuthIdentity, TokenVerifier } from '../../infra/auth/token-verifier.js'
import type { UsersService } from '../identity/users.service.js'
import type { SearchesService } from './searches.service.js'

const USER_ID = '7b0c5a1e-3f2d-4c8b-9a6e-1d2f3a4b5c6d'
const SEARCH_ID = '019abc12-0000-7000-8000-00000000a5e1'
const AUTH = { authorization: 'Bearer good-token' }
const identity: AuthIdentity = {
  userId: USER_ID,
  email: 'me@example.com',
  name: null,
  avatarUrl: null,
}
const verifier: TokenVerifier = { verify: async () => identity }

const search: Search = {
  id: SEARCH_ID,
  name: 'Node BR',
  enabled: true,
  criteria: {
    includeTerms: ['node'],
    excludeTerms: [],
    seniorities: ['mid', 'senior'],
    locations: ['brazil'],
    workModes: [],
  },
  sources: [{ key: 'github-issues', options: { repos: ['backend-br/vagas'] } }],
  lastRunAt: null,
  jobCount: 0,
  createdAt: '2026-11-29T12:00:00.000Z',
}

function setup() {
  const searchesService = {
    list: vi.fn(async () => [search]),
    get: vi.fn(async () => search),
    create: vi.fn(async () => search),
    update: vi.fn(async () => search),
    remove: vi.fn(async () => {}),
  }
  const usersService = { syncFromIdentity: vi.fn(async () => ({}) as never) }
  const app = buildTestApp({
    tokenVerifier: verifier,
    searchesService: searchesService as unknown as SearchesService,
    usersService: usersService as unknown as UsersService,
  })
  return { app, searchesService, usersService }
}

describe('searches routes', () => {
  it('requires authentication', async () => {
    const response = await buildTestApp().inject({ method: 'GET', url: '/searches' })
    expect(response.statusCode).toBe(401)
  })

  it('GET /searches lists the user searches', async () => {
    const { app, searchesService } = setup()
    const response = await app.inject({ method: 'GET', url: '/searches', headers: AUTH })
    expect(response.json()).toEqual({ items: [search] })
    expect(searchesService.list).toHaveBeenCalledWith(USER_ID)
  })

  it('POST /searches syncs the user, applies defaults and creates (201)', async () => {
    const { app, searchesService, usersService } = setup()

    const response = await app.inject({
      method: 'POST',
      url: '/searches',
      headers: AUTH,
      payload: {
        name: 'Node BR',
        criteria: { includeTerms: ['node'] },
        sources: [{ key: 'remotive' }],
      },
    })

    expect(response.statusCode).toBe(201)
    expect(usersService.syncFromIdentity).toHaveBeenCalled()
    expect(searchesService.create).toHaveBeenCalledWith(USER_ID, {
      name: 'Node BR',
      enabled: true,
      criteria: {
        includeTerms: ['node'],
        excludeTerms: [],
        seniorities: [],
        locations: [],
        workModes: [],
      },
      sources: [{ key: 'remotive', options: {} }],
    })
  })

  it('POST /searches rejects a search without sources (400)', async () => {
    const { app, searchesService } = setup()

    const response = await app.inject({
      method: 'POST',
      url: '/searches',
      headers: AUTH,
      payload: { name: 'Nada', criteria: {}, sources: [] },
    })

    expect(response.statusCode).toBe(400)
    expect(errorResponseSchema.parse(response.json()).error.code).toBe('VALIDATION_ERROR')
    expect(searchesService.create).not.toHaveBeenCalled()
  })

  it('PATCH and DELETE /searches/:id', async () => {
    const { app, searchesService } = setup()

    const patched = await app.inject({
      method: 'PATCH',
      url: `/searches/${SEARCH_ID}`,
      headers: AUTH,
      payload: { enabled: false },
    })
    const deleted = await app.inject({
      method: 'DELETE',
      url: `/searches/${SEARCH_ID}`,
      headers: AUTH,
    })

    expect(patched.statusCode).toBe(200)
    expect(searchesService.update).toHaveBeenCalledWith(USER_ID, SEARCH_ID, { enabled: false })
    expect(deleted.statusCode).toBe(204)
  })
})
