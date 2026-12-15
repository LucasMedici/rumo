import type {
  AiConnection,
  AiConnectionsResponse,
  AiConnectionWithModels,
  AiProvider,
} from '@rumo/contracts'
import type { SecretBox } from '../../infra/crypto/secret-box.js'
import type { HttpClient } from '../../infra/http/http-client.js'
import type { Prisma } from '../../infra/prisma.js'
import { NotFoundError } from '../../shared/errors.js'
import { AiModelUnavailableError, AiNotConfiguredError } from './ai.errors.js'
import { keyHint } from './domain/key-hint.js'
import { type AiPlatform, aiPlatforms } from './platforms.js'

type Deps = {
  prisma: Prisma
  http: HttpClient
  /** Null when the server has no AI_KEYS_ENCRYPTION_KEY: the connections are unavailable. */
  secretBox: SecretBox | null
  platforms?: Record<AiProvider, AiPlatform>
  now?: () => Date
}

type Row = { provider: AiProvider; keyHint: string; model: string | null; verifiedAt: Date }

const toConnection = (row: Row): AiConnection => ({
  provider: row.provider,
  keyHint: row.keyHint,
  model: row.model,
  verifiedAt: row.verifiedAt.toISOString(),
})

/** The key is bound to its owner and platform: a sealed key copied to another row won't open. */
const keyContext = (userId: string, provider: AiProvider) => `${userId}:${provider}`

/**
 * The user's AI connections: their own API key per platform, checked with the platform before
 * being saved (encrypted), and the model chosen for the resumes.
 */
export class AiConnectionsService {
  private readonly platforms: Record<AiProvider, AiPlatform>
  private readonly now: () => Date

  constructor(private readonly deps: Deps) {
    this.platforms = deps.platforms ?? aiPlatforms
    this.now = deps.now ?? (() => new Date())
  }

  async list(userId: string): Promise<AiConnectionsResponse> {
    const rows = await this.deps.prisma.userAiConnection.findMany({
      where: { userId },
      orderBy: { createdAt: 'asc' },
    })
    return { available: this.deps.secretBox !== null, connections: rows.map(toConnection) }
  }

  /** Checks the key with the platform and saves it (replacing a previous one). */
  async connect(userId: string, provider: AiProvider, apiKey: string) {
    const box = this.box()
    const models = await this.platforms[provider].listModels(this.deps.http, apiKey)
    const existing = await this.deps.prisma.userAiConnection.findUnique({
      where: { userId_provider: { userId, provider } },
      select: { model: true },
    })
    const keepModel = existing?.model && models.some((model) => model.id === existing.model)
    const data = {
      encryptedKey: box.seal(apiKey, keyContext(userId, provider)),
      keyHint: keyHint(apiKey),
      // The user picks the model (prices differ a lot and the API doesn't tell them).
      model: keepModel ? existing.model : null,
      verifiedAt: this.now(),
    }
    const row = await this.deps.prisma.userAiConnection.upsert({
      where: { userId_provider: { userId, provider } },
      create: { userId, provider, ...data },
      update: data,
    })
    return { connection: toConnection(row), models } satisfies AiConnectionWithModels
  }

  /** The models the saved key can use now (it also refreshes `verifiedAt`). */
  async models(userId: string, provider: AiProvider): Promise<AiConnectionWithModels> {
    const { models } = await this.checkSavedKey(userId, provider)
    const row = await this.deps.prisma.userAiConnection.update({
      where: { userId_provider: { userId, provider } },
      data: { verifiedAt: this.now() },
    })
    return { connection: toConnection(row), models }
  }

  /** Chooses the model for the resumes (one the key can use). */
  async setModel(userId: string, provider: AiProvider, model: string): Promise<AiConnection> {
    const { models } = await this.checkSavedKey(userId, provider)
    if (!models.some((entry) => entry.id === model)) throw new AiModelUnavailableError(model)
    const row = await this.deps.prisma.userAiConnection.update({
      where: { userId_provider: { userId, provider } },
      data: { model, verifiedAt: this.now() },
    })
    return toConnection(row)
  }

  /** Deletes the saved key. */
  async remove(userId: string, provider: AiProvider): Promise<void> {
    const { count } = await this.deps.prisma.userAiConnection.deleteMany({
      where: { userId, provider },
    })
    if (count === 0) throw new NotFoundError('AI connection')
  }

  private async checkSavedKey(userId: string, provider: AiProvider) {
    const box = this.box()
    const row = await this.deps.prisma.userAiConnection.findUnique({
      where: { userId_provider: { userId, provider } },
      select: { encryptedKey: true },
    })
    if (!row) throw new NotFoundError('AI connection')
    const apiKey = box.open(row.encryptedKey, keyContext(userId, provider))
    return { models: await this.platforms[provider].listModels(this.deps.http, apiKey) }
  }

  private box(): SecretBox {
    if (!this.deps.secretBox) throw new AiNotConfiguredError()
    return this.deps.secretBox
  }
}
