import type { SearchBatch } from '@rumo/contracts'
import { describe, expect, it, vi } from 'vitest'
import { buildTestApp } from '../../../test/helpers.js'
import type { TokenVerifier } from '../../infra/auth/token-verifier.js'
import type { SearchRunsService } from './search-runs.service.js'

const USER_ID = '7b0c5a1e-3f2d-4c8b-9a6e-1d2f3a4b5c6d'
const AUTH = { authorization: 'Bearer good-token' }
const verifier: TokenVerifier = {
  verify: async () => ({ userId: USER_ID, email: 'me@example.com', name: null, avatarUrl: null }),
}

const batch: SearchBatch = {
  id: '019abc12-0000-7000-8000-00000000ba7c',
  status: 'running',
  searchIds: ['019abc12-0000-7000-8000-00000000a5e1'],
  startedAt: '2026-11-29T12:00:00.000Z',
  finishedAt: null,
  runs: [
    {
      id: '019abc12-0000-7000-8000-000000000001',
      sourceKey: 'remotive',
      sourceName: 'Remotive',
      status: 'running',
      stage: 'Baixando as vagas remotas da Remotive',
      processed: 0,
      startedAt: '2026-11-29T12:00:00.000Z',
      finishedAt: null,
      nextRunAt: null,
      stats: {
        fetched: 0,
        created: 0,
        updated: 0,
        unchanged: 0,
        failed: 0,
        skipped: 0,
        filtered: 0,
      },
      error: null,
    },
  ],
}

function setup() {
  const searchRunsService = {
    start: vi.fn(async () => batch),
    latest: vi.fn(async (): Promise<SearchBatch | null> => batch),
  }
  const app = buildTestApp({
    tokenVerifier: verifier,
    searchRunsService: searchRunsService as unknown as SearchRunsService,
  })
  return { app, searchRunsService }
}

describe('search runs routes', () => {
  it('requires authentication', async () => {
    const response = await buildTestApp().inject({
      method: 'POST',
      url: '/searches/runs',
      payload: {},
    })
    expect(response.statusCode).toBe(401)
  })

  it('POST /searches/runs starts every enabled search (202)', async () => {
    const { app, searchRunsService } = setup()

    const response = await app.inject({
      method: 'POST',
      url: '/searches/runs',
      headers: AUTH,
      payload: {},
    })

    expect(response.statusCode).toBe(202)
    expect(response.json()).toEqual(batch)
    expect(searchRunsService.start).toHaveBeenCalledWith(USER_ID, {})
  })

  it('POST /searches/runs can run chosen searches only', async () => {
    const { app, searchRunsService } = setup()
    const searchIds = ['019abc12-0000-7000-8000-00000000a5e1']

    await app.inject({
      method: 'POST',
      url: '/searches/runs',
      headers: AUTH,
      payload: { searchIds },
    })

    expect(searchRunsService.start).toHaveBeenCalledWith(USER_ID, { searchIds })
  })

  it('GET /searches/runs/latest returns the last batch, or null', async () => {
    const { app, searchRunsService } = setup()

    const first = await app.inject({ method: 'GET', url: '/searches/runs/latest', headers: AUTH })
    searchRunsService.latest.mockResolvedValueOnce(null)
    const second = await app.inject({ method: 'GET', url: '/searches/runs/latest', headers: AUTH })

    expect(first.json()).toEqual({ batch })
    expect(second.json()).toEqual({ batch: null })
  })
})
