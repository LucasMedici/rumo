import { describe, expect, it, vi } from 'vitest'
import { buildTestApp } from '../../../test/helpers.js'
import type { TokenVerifier } from '../../infra/auth/token-verifier.js'
import type { UsersService } from '../identity/users.service.js'
import { AiKeyRejectedError } from './ai.errors.js'
import type { AiConnectionsService } from './ai-connections.service.js'

const USER_ID = '7b0c5a1e-3f2d-4c8b-9a6e-1d2f3a4b5c6d'
const AUTH = { authorization: 'Bearer good-token' }
const KEY = 'sk-proj-AbCdEfGhIjKlMnOpQrStUvWxYz0123a1b2'
const verifier: TokenVerifier = {
  verify: async () => ({ userId: USER_ID, email: 'me@example.com', name: null, avatarUrl: null }),
}
const connection = {
  provider: 'openai' as const,
  keyHint: 'sk-proj-…a1b2',
  model: 'gpt-5-mini',
  verifiedAt: '2026-12-15T12:00:00.000Z',
  inputPrice: null,
  outputPrice: null,
}
const models = [{ id: 'gpt-5-mini' }]

function setup() {
  const service = {
    list: vi.fn(async () => ({ available: true, connections: [connection] })),
    connect: vi.fn(async () => ({ connection, models })),
    models: vi.fn(async () => ({ connection, models })),
    update: vi.fn(async () => connection),
    remove: vi.fn(async () => {}),
  }
  const usersService = { syncFromIdentity: vi.fn(async () => ({}) as never) }
  const app = buildTestApp({
    tokenVerifier: verifier,
    aiConnectionsService: service as unknown as AiConnectionsService,
    usersService: usersService as unknown as UsersService,
  })
  return { app, service, usersService }
}

describe('ai routes', () => {
  it('requires authentication (401 before validating the body)', async () => {
    const response = await buildTestApp().inject({
      method: 'PUT',
      url: '/ai/connections/openai',
      payload: {},
    })
    expect(response.statusCode).toBe(401)
  })

  it('GET /ai/connections lists them', async () => {
    const { app } = setup()
    const response = await app.inject({ method: 'GET', url: '/ai/connections', headers: AUTH })
    expect(response.json()).toEqual({ available: true, connections: [connection] })
  })

  it('PUT saves the key and never echoes it', async () => {
    const { app, service, usersService } = setup()

    const response = await app.inject({
      method: 'PUT',
      url: '/ai/connections/openai',
      headers: AUTH,
      payload: { apiKey: `  ${KEY}  ` },
    })

    expect(response.statusCode).toBe(200)
    expect(usersService.syncFromIdentity).toHaveBeenCalled()
    expect(service.connect).toHaveBeenCalledWith(USER_ID, 'openai', KEY)
    expect(response.body).not.toContain(KEY)
  })

  it('rejects unknown platforms and malformed keys (400)', async () => {
    const { app, service } = setup()
    for (const [url, apiKey] of [
      ['/ai/connections/deepseek', KEY],
      ['/ai/connections/openai', 'short'],
      ['/ai/connections/openai', 'sk-proj with spaces inside the key 123456'],
    ]) {
      const response = await app.inject({ method: 'PUT', url, headers: AUTH, payload: { apiKey } })
      expect(response.statusCode).toBe(400)
      expect(response.body).not.toContain('with spaces inside')
    }
    expect(service.connect).not.toHaveBeenCalled()
  })

  it('answers 422 when the platform rejects the key', async () => {
    const { app, service } = setup()
    service.connect.mockRejectedValueOnce(new AiKeyRejectedError('OpenAI'))
    const response = await app.inject({
      method: 'PUT',
      url: '/ai/connections/openai',
      headers: AUTH,
      payload: { apiKey: KEY },
    })
    expect(response.statusCode).toBe(422)
    expect(response.json().error.code).toBe('AI_KEY_REJECTED')
  })

  it('lists models, changes the model and removes the key', async () => {
    const { app, service } = setup()

    const listed = await app.inject({
      method: 'GET',
      url: '/ai/connections/openai/models',
      headers: AUTH,
    })
    expect(listed.json()).toEqual({ connection, models })

    const patched = await app.inject({
      method: 'PATCH',
      url: '/ai/connections/openai',
      headers: AUTH,
      payload: { model: 'gpt-5' },
    })
    expect(patched.statusCode).toBe(200)
    expect(service.update).toHaveBeenCalledWith(USER_ID, 'openai', { model: 'gpt-5' })

    const priced = await app.inject({
      method: 'PATCH',
      url: '/ai/connections/openai',
      headers: AUTH,
      payload: { inputPrice: 0.1, outputPrice: 0.5 },
    })
    expect(priced.statusCode).toBe(200)
    expect(service.update).toHaveBeenLastCalledWith(USER_ID, 'openai', {
      inputPrice: 0.1,
      outputPrice: 0.5,
    })
    const empty = await app.inject({
      method: 'PATCH',
      url: '/ai/connections/openai',
      headers: AUTH,
      payload: {},
    })
    expect(empty.statusCode).toBe(400)

    const removed = await app.inject({
      method: 'DELETE',
      url: '/ai/connections/openai',
      headers: AUTH,
    })
    expect(removed.statusCode).toBe(204)
    expect(service.remove).toHaveBeenCalledWith(USER_ID, 'openai')
  })

  it('limits key checks to 10 a minute', async () => {
    const { app } = setup()
    const codes: number[] = []
    for (let attempt = 0; attempt < 11; attempt++) {
      const response = await app.inject({
        method: 'PUT',
        url: '/ai/connections/openai',
        headers: AUTH,
        payload: { apiKey: KEY },
      })
      codes.push(response.statusCode)
    }
    expect(codes.slice(0, 10).every((code) => code === 200)).toBe(true)
    expect(codes[10]).toBe(429)
  })
})
