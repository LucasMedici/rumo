import { cleanupResultSchema, storageSummarySchema } from '@rumo/contracts'
import { describe, expect, it, vi } from 'vitest'
import { buildTestApp } from '../../../test/helpers.js'
import type { TokenVerifier } from '../../infra/auth/token-verifier.js'
import type { StorageService } from './storage.service.js'

const AUTH = { authorization: 'Bearer good-token' }
const verifier: TokenVerifier = {
  verify: async () => ({
    userId: '7b0c5a1e-3f2d-4c8b-9a6e-1d2f3a4b5c6d',
    email: 'me@example.com',
    name: null,
    avatarUrl: null,
  }),
}

const summary = storageSummarySchema.parse({
  database: { usedBytes: 12_000_000, limitBytes: 524_288_000, appBytes: 1_600_000 },
  level: 'ok',
  jobs: { total: 58, kept: 2, bySource: [{ key: 'remotive', name: 'Remotive', count: 17 }] },
  tables: [{ name: 'jobs', bytes: 280_000 }],
  estimate: { bytesPerJob: 20_480, remainingJobs: 25_000 },
  retention: { maxPostingAgeDays: 30, unseenDays: 30, maxAgeDays: 60 },
})
const result = cleanupResultSchema.parse({
  jobs: 3,
  rawPostings: 5,
  companies: 1,
  usedBytesBefore: 12_000_000,
  usedBytesAfter: 11_000_000,
})

function setup() {
  const storageService = {
    summary: vi.fn(async () => summary),
    cleanupPreview: vi.fn(async () => ({ jobs: 3, rawPostings: 4 })),
    cleanup: vi.fn(async () => result),
  }
  const app = buildTestApp({
    tokenVerifier: verifier,
    storageService: storageService as unknown as StorageService,
  })
  return { app, storageService }
}

describe('storage routes', () => {
  it('requires authentication', async () => {
    const app = buildTestApp()
    const response = await app.inject({ method: 'GET', url: '/storage' })
    expect(response.statusCode).toBe(401)
  })

  it('GET /storage returns the summary', async () => {
    const { app } = setup()
    const response = await app.inject({ method: 'GET', url: '/storage', headers: AUTH })
    expect(response.statusCode).toBe(200)
    expect(response.json()).toEqual(summary)
  })

  it('GET /storage/cleanup previews the cleanup without removing anything', async () => {
    const { app, storageService } = setup()
    const response = await app.inject({ method: 'GET', url: '/storage/cleanup', headers: AUTH })
    expect(response.json()).toEqual({ jobs: 3, rawPostings: 4 })
    expect(storageService.cleanup).not.toHaveBeenCalled()
  })

  it('POST /storage/cleanup frees up space', async () => {
    const { app, storageService } = setup()
    const response = await app.inject({ method: 'POST', url: '/storage/cleanup', headers: AUTH })
    expect(response.statusCode).toBe(200)
    expect(response.json()).toEqual(result)
    expect(storageService.cleanup).toHaveBeenCalledOnce()
  })
})
