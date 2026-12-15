import type { AiModel, AiProvider } from '@rumo/contracts'
import { z } from 'zod'
import { type HttpClient, HttpError } from '../../infra/http/http-client.js'
import { AiKeyRejectedError, AiProviderUnavailableError } from './ai.errors.js'
import { curateOpenAiModels } from './domain/openai-models.js'

/** What Rumo needs from each AI platform (more methods arrive with the resume generation). */
export type AiPlatform = {
  /** Name shown in messages ("OpenAI"). */
  name: string
  /** The text models the key can use, curated. Also how a key is checked: a bad key fails here. */
  listModels(http: HttpClient, apiKey: string): Promise<AiModel[]>
}

const openAiModelsResponse = z.object({ data: z.array(z.object({ id: z.string() })) })

export const openAiPlatform: AiPlatform = {
  name: 'OpenAI',
  async listModels(http, apiKey) {
    let body: unknown
    try {
      body = await http.getJson('https://api.openai.com/v1/models', {
        headers: { Authorization: `Bearer ${apiKey}` },
      })
    } catch (error) {
      if (error instanceof HttpError && (error.status === 401 || error.status === 403)) {
        throw new AiKeyRejectedError('OpenAI')
      }
      throw new AiProviderUnavailableError('OpenAI', { cause: error })
    }
    const parsed = openAiModelsResponse.safeParse(body)
    if (!parsed.success) throw new AiProviderUnavailableError('OpenAI', { cause: parsed.error })
    return curateOpenAiModels(parsed.data.data.map((model) => model.id))
  },
}

export const aiPlatforms: Record<AiProvider, AiPlatform> = { openai: openAiPlatform }
