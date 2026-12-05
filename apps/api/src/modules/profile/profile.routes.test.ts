import type { Profile } from '@rumo/contracts'
import { describe, expect, it, vi } from 'vitest'
import { buildTestApp } from '../../../test/helpers.js'
import type { TokenVerifier } from '../../infra/auth/token-verifier.js'
import type { UsersService } from '../identity/users.service.js'
import type { ProfileService } from './profile.service.js'

const USER_ID = '7b0c5a1e-3f2d-4c8b-9a6e-1d2f3a4b5c6d'
const AUTH = { authorization: 'Bearer good-token' }
const verifier: TokenVerifier = {
  verify: async () => ({ userId: USER_ID, email: 'me@example.com', name: null, avatarUrl: null }),
}
const profile: Profile = {
  skills: [{ skill: 'nodejs', level: 'experienced' }],
  targetSeniorities: ['mid'],
  locations: ['brazil'],
  workModes: ['remote'],
  targetRoles: ['Backend'],
  blockedCompanies: ['Mercor'],
  updatedAt: '2026-12-02T12:00:00.000Z',
}
const { updatedAt: _, ...input } = profile

function setup() {
  const profileService = { get: vi.fn(async () => profile), update: vi.fn(async () => profile) }
  const usersService = { syncFromIdentity: vi.fn(async () => ({}) as never) }
  const app = buildTestApp({
    tokenVerifier: verifier,
    profileService: profileService as unknown as ProfileService,
    usersService: usersService as unknown as UsersService,
  })
  return { app, profileService, usersService }
}

describe('profile routes', () => {
  it('requires authentication', async () => {
    const response = await buildTestApp().inject({ method: 'GET', url: '/profile' })
    expect(response.statusCode).toBe(401)
  })

  it('GET /profile returns the profile', async () => {
    const { app } = setup()
    const response = await app.inject({ method: 'GET', url: '/profile', headers: AUTH })
    expect(response.json()).toEqual(profile)
  })

  it('PUT /profile saves the whole profile', async () => {
    const { app, profileService, usersService } = setup()

    const response = await app.inject({
      method: 'PUT',
      url: '/profile',
      headers: AUTH,
      payload: input,
    })

    expect(response.statusCode).toBe(200)
    expect(usersService.syncFromIdentity).toHaveBeenCalled()
    expect(profileService.update).toHaveBeenCalledWith(USER_ID, input)
  })

  it('rejects unknown technologies and repeated ones (400)', async () => {
    const { app, profileService } = setup()
    for (const skills of [
      [{ skill: 'cobol', level: 'experienced' }],
      [
        { skill: 'nodejs', level: 'experienced' },
        { skill: 'nodejs', level: 'learning' },
      ],
    ]) {
      const response = await app.inject({
        method: 'PUT',
        url: '/profile',
        headers: AUTH,
        payload: { ...input, skills },
      })
      expect(response.statusCode).toBe(400)
    }
    expect(profileService.update).not.toHaveBeenCalled()
  })
})
