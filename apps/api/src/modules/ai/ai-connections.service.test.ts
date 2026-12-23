import { randomBytes } from 'node:crypto'
import { describe, expect, it, vi } from 'vitest'
import { createSecretBox } from '../../infra/crypto/secret-box.js'
import type { Prisma } from '../../infra/prisma.js'
import { NotFoundError } from '../../shared/errors.js'
import {
  AiKeyRejectedError,
  AiModelNotSelectedError,
  AiModelUnavailableError,
  AiNotConfiguredError,
  AiNotConnectedError,
} from './ai.errors.js'
import { AiConnectionsService } from './ai-connections.service.js'
import type { AiHttp, AiPlatform } from './platforms.js'

const USER_ID = '7b0c5a1e-3f2d-4c8b-9a6e-1d2f3a4b5c6d'
const KEY = 'sk-proj-AbCdEfGhIjKlMnOpQrStUvWxYz0123a1b2'
const NOW = new Date('2026-12-15T12:00:00Z')
const MODELS = [{ id: 'gpt-6-luna' }, { id: 'gpt-5-mini' }, { id: 'gpt-4.1' }]

function setup({ withBox = true } = {}) {
  const box = createSecretBox(randomBytes(32))
  const saved = { current: null as Record<string, unknown> | null }
  const db = {
    userAiConnection: {
      findMany: vi.fn(async () => (saved.current ? [saved.current] : [])),
      findUnique: vi.fn(async () => saved.current),
      upsert: vi.fn(async (args: { create: Record<string, unknown> }) => {
        saved.current = { ...args.create }
        return saved.current
      }),
      update: vi.fn(async (args: { data: Record<string, unknown> }) => {
        saved.current = { ...saved.current, ...args.data }
        return saved.current
      }),
      deleteMany: vi.fn(async () => ({ count: saved.current ? 1 : 0 })),
    },
  }
  const listModels = vi.fn(async (_http: AiHttp, apiKey: string) => {
    if (apiKey !== KEY) throw new AiKeyRejectedError('OpenAI')
    return MODELS
  })
  const generate = vi.fn(async (_http: AiHttp, apiKey: string) => {
    if (apiKey !== KEY) throw new AiKeyRejectedError('OpenAI')
    return { output: { ok: true }, usage: { inputTokens: 6_000, outputTokens: 2_000 } }
  })
  const platform: AiPlatform = { name: 'OpenAI', listModels, generate }
  const service = new AiConnectionsService({
    prisma: db as unknown as Prisma,
    http: {} as AiHttp,
    secretBox: withBox ? box : null,
    platforms: { openai: platform },
    now: () => NOW,
  })
  return { service, db, box, listModels, generate, saved }
}

/** A saved row, as `connect` would have written it. */
function savedRow(
  box: ReturnType<typeof createSecretBox>,
  model: string | null = 'gpt-5-mini',
  prices: { inputPrice: number | null; outputPrice: number | null } = {
    inputPrice: null,
    outputPrice: null,
  },
) {
  return {
    userId: USER_ID,
    provider: 'openai',
    encryptedKey: box.seal(KEY, `${USER_ID}:openai`),
    keyHint: 'sk-proj-…a1b2',
    model,
    verifiedAt: NOW,
    ...prices,
  }
}

describe('AiConnectionsService.connect', () => {
  it('checks the key, saves it encrypted with only a hint in clear, and leaves the model to the user', async () => {
    const { service, db, box } = setup()

    const result = await service.connect(USER_ID, 'openai', KEY)

    expect(result).toEqual({
      connection: {
        provider: 'openai',
        keyHint: 'sk-proj-…a1b2',
        model: null,
        verifiedAt: NOW.toISOString(),
        inputPrice: null,
        outputPrice: null,
      },
      models: MODELS,
    })
    const create = db.userAiConnection.upsert.mock.calls[0]?.[0].create as Record<string, string>
    expect(JSON.stringify(create)).not.toContain(KEY)
    expect(box.open(create.encryptedKey ?? '', `${USER_ID}:openai`)).toBe(KEY)
  })

  it('keeps the chosen model (and its prices) when the new key can still use it', async () => {
    const { service, box, saved, db } = setup()
    saved.current = savedRow(box, 'gpt-4.1', { inputPrice: 2, outputPrice: 8 })
    db.userAiConnection.upsert.mockImplementationOnce(
      async (args: { create: Record<string, unknown> }) => {
        const { update } = args as unknown as { update: Record<string, unknown> }
        saved.current = { ...saved.current, ...update }
        return saved.current
      },
    )
    const result = await service.connect(USER_ID, 'openai', KEY)
    expect(result.connection).toMatchObject({ model: 'gpt-4.1', inputPrice: 2, outputPrice: 8 })
  })

  it('clears the model and its prices when the new key can no longer use it', async () => {
    const { service, box, saved, db } = setup()
    saved.current = savedRow(box, 'gpt-5.6-luna', { inputPrice: 2, outputPrice: 8 })
    db.userAiConnection.upsert.mockImplementationOnce(
      async (args: { create: Record<string, unknown> }) => {
        const { update } = args as unknown as { update: Record<string, unknown> }
        saved.current = { ...saved.current, ...update }
        return saved.current
      },
    )
    const result = await service.connect(USER_ID, 'openai', KEY)
    expect(result.connection).toMatchObject({ model: null, inputPrice: null, outputPrice: null })
  })

  it('saves nothing when the platform rejects the key', async () => {
    const { service, db } = setup()
    await expect(service.connect(USER_ID, 'openai', 'sk-wrong-key-000000000000')).rejects.toThrow(
      AiKeyRejectedError,
    )
    expect(db.userAiConnection.upsert).not.toHaveBeenCalled()
  })

  it('is unavailable without the server master key', async () => {
    const { service, listModels } = setup({ withBox: false })
    await expect(service.connect(USER_ID, 'openai', KEY)).rejects.toThrow(AiNotConfiguredError)
    expect(listModels).not.toHaveBeenCalled()
    expect((await service.list(USER_ID)).available).toBe(false)
  })
})

describe('AiConnectionsService with a saved key', () => {
  it('lists the connections without the key', async () => {
    const { service, box, saved } = setup()
    saved.current = savedRow(box)
    const result = await service.list(USER_ID)
    expect(result.connections).toEqual([
      {
        provider: 'openai',
        keyHint: 'sk-proj-…a1b2',
        model: 'gpt-5-mini',
        verifiedAt: NOW.toISOString(),
        inputPrice: null,
        outputPrice: null,
      },
    ])
    expect(JSON.stringify(result)).not.toContain('encrypted')
  })

  it('uses the decrypted key to list the models and to change the model', async () => {
    const setupResult = setup()
    setupResult.saved.current = savedRow(setupResult.box)

    expect((await setupResult.service.models(USER_ID, 'openai')).models).toEqual(MODELS)
    expect(setupResult.listModels).toHaveBeenCalledWith(expect.anything(), KEY)

    const connection = await setupResult.service.update(USER_ID, 'openai', {
      model: 'gpt-6-luna',
    })
    expect(connection.model).toBe('gpt-6-luna')
  })

  it('refuses a model the key cannot use', async () => {
    const setupResult = setup()
    setupResult.saved.current = savedRow(setupResult.box)
    await expect(
      setupResult.service.update(USER_ID, 'openai', { model: 'gpt-9-ultra' }),
    ).rejects.toThrow(AiModelUnavailableError)
  })

  it('saves the prices without asking the platform', async () => {
    const { service, box, saved, listModels } = setup()
    saved.current = savedRow(box)
    const connection = await service.update(USER_ID, 'openai', {
      inputPrice: 0.1,
      outputPrice: 0.5,
    })
    expect(connection).toMatchObject({ model: 'gpt-5-mini', inputPrice: 0.1, outputPrice: 0.5 })
    expect(listModels).not.toHaveBeenCalled()
  })

  it('a new model starts without prices, unless they come with it', async () => {
    const { service, box, saved } = setup()
    saved.current = savedRow(box, 'gpt-5-mini', { inputPrice: 0.25, outputPrice: 2 })
    expect(await service.update(USER_ID, 'openai', { model: 'gpt-6-luna' })).toMatchObject({
      inputPrice: null,
      outputPrice: null,
    })
    expect(
      await service.update(USER_ID, 'openai', {
        model: 'gpt-4.1',
        inputPrice: 2,
        outputPrice: 8,
      }),
    ).toMatchObject({ model: 'gpt-4.1', inputPrice: 2, outputPrice: 8 })
  })

  it('generates with the chosen model and reports the cost from the saved prices', async () => {
    const { service, box, saved, generate } = setup()
    saved.current = savedRow(box, 'gpt-6-luna', { inputPrice: 0.1, outputPrice: 0.5 })
    const request = {
      instructions: 'rules',
      input: 'data',
      schema: { name: 'x', schema: {} },
      maxOutputTokens: 100,
    }

    const result = await service.generate(USER_ID, request)

    expect(generate).toHaveBeenCalledWith(expect.anything(), KEY, {
      ...request,
      model: 'gpt-6-luna',
    })
    expect(result).toMatchObject({ provider: 'openai', model: 'gpt-6-luna', output: { ok: true } })
    expect(result.costUsd).toBeCloseTo(0.0016, 8) // 6k × 0.10 + 2k × 0.50, per million
  })

  it('cannot generate without a key or a chosen model', async () => {
    const request = { instructions: '', input: '', schema: { name: 'x', schema: {} } }
    const empty = setup()
    await expect(
      empty.service.generate(USER_ID, { ...request, maxOutputTokens: 1 }),
    ).rejects.toThrow(AiNotConnectedError)

    const noModel = setup()
    noModel.saved.current = savedRow(noModel.box, null)
    await expect(
      noModel.service.generate(USER_ID, { ...request, maxOutputTokens: 1 }),
    ).rejects.toThrow(AiModelNotSelectedError)
    expect(noModel.generate).not.toHaveBeenCalled()
  })

  it('removes the key, and says so when there is none', async () => {
    const setupResult = setup()
    setupResult.saved.current = savedRow(setupResult.box)
    await setupResult.service.remove(USER_ID, 'openai')
    expect(setupResult.db.userAiConnection.deleteMany).toHaveBeenCalledWith({
      where: { userId: USER_ID, provider: 'openai' },
    })
    await expect(setup().service.remove(USER_ID, 'openai')).rejects.toThrow(NotFoundError)
  })
})
