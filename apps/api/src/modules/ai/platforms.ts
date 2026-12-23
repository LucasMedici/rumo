import type { AiModel, AiProvider } from '@rumo/contracts'
import { z } from 'zod'
import { type HttpClient, HttpError, type JsonPoster } from '../../infra/http/http-client.js'
import {
  AiInvalidOutputError,
  AiKeyRejectedError,
  AiModelUnavailableError,
  AiProviderUnavailableError,
  AiQuotaExceededError,
} from './ai.errors.js'
import { curateOpenAiModels } from './domain/openai-models.js'

export type AiHttp = HttpClient & JsonPoster

/** A request for an answer in a fixed JSON shape (structured output). */
export type AiGenerateRequest = {
  model: string
  /** The rules (system prompt). */
  instructions: string
  /** The data to work on. */
  input: string
  /** JSON Schema the answer must follow (strict: every field required, no extra fields). */
  schema: { name: string; schema: Record<string, unknown> }
  maxOutputTokens: number
}

export type AiUsage = { inputTokens: number; outputTokens: number }
export type AiGenerateResult = { output: unknown; usage: AiUsage }

/** What Rumo needs from each AI platform. */
export type AiPlatform = {
  /** Name shown in messages ("OpenAI"). */
  name: string
  /** The text models the key can use, curated. Also how a key is checked: a bad key fails here. */
  listModels(http: AiHttp, apiKey: string): Promise<AiModel[]>
  /** One answer as parsed JSON, with the tokens the platform charged. */
  generate(http: AiHttp, apiKey: string, request: AiGenerateRequest): Promise<AiGenerateResult>
}

const openAiModelsResponse = z.object({ data: z.array(z.object({ id: z.string() })) })

const openAiResponse = z.object({
  status: z.string(),
  incomplete_details: z.object({ reason: z.string() }).nullish(),
  output: z.array(
    z.looseObject({
      type: z.string(),
      content: z
        .array(
          z.looseObject({
            type: z.string(),
            text: z.string().optional(),
            refusal: z.string().optional(),
          }),
        )
        .optional(),
    }),
  ),
  usage: z.object({ input_tokens: z.number(), output_tokens: z.number() }),
})

const openAiError = z.object({
  error: z.object({
    code: z.string().nullish(),
    param: z.string().nullish(),
    message: z.string().nullish(),
  }),
})

/** Generation takes a while (tens of seconds with reasoning models). */
const GENERATE_TIMEOUT_MS = 120_000

function errorInfo(error: unknown) {
  const parsed = error instanceof HttpError ? openAiError.safeParse(error.body) : null
  return parsed?.success ? parsed.data.error : null
}

/** A 400 because the model has no reasoning settings (older, non-reasoning models). */
function rejectsReasoning(error: unknown): boolean {
  if (!(error instanceof HttpError) || error.status !== 400) return false
  const info = errorInfo(error)
  return Boolean(info?.param?.startsWith('reasoning') || info?.message?.includes('reasoning'))
}

function toAiError(error: unknown, model: string): Error {
  if (!(error instanceof HttpError))
    return error instanceof Error ? error : new Error(String(error))
  const info = errorInfo(error)
  if (error.status === 401 || error.status === 403) return new AiKeyRejectedError('OpenAI')
  if (error.status === 429 && info?.code === 'insufficient_quota') {
    return new AiQuotaExceededError('OpenAI')
  }
  if (error.status === 404 || info?.code === 'model_not_found') {
    return new AiModelUnavailableError(model)
  }
  return new AiProviderUnavailableError('OpenAI', { cause: error })
}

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

  // Responses API. `store: false`: OpenAI doesn't keep the profile and the job for later use.
  async generate(http, apiKey, request) {
    const call = (reasoning: boolean) =>
      http.postJson(
        'https://api.openai.com/v1/responses',
        {
          model: request.model,
          instructions: request.instructions,
          input: request.input,
          store: false,
          max_output_tokens: request.maxOutputTokens,
          // Low effort: selecting and rephrasing doesn't need long reasoning, which is billed.
          ...(reasoning && { reasoning: { effort: 'low' } }),
          text: {
            format: {
              type: 'json_schema',
              name: request.schema.name,
              schema: request.schema.schema,
              strict: true,
            },
          },
        },
        { headers: { Authorization: `Bearer ${apiKey}` }, timeoutMs: GENERATE_TIMEOUT_MS },
      )

    let body: unknown
    try {
      body = await call(true).catch((error) => {
        // Models without reasoning reject the setting: ask again without it.
        if (rejectsReasoning(error)) return call(false)
        throw error
      })
    } catch (error) {
      throw toAiError(error, request.model)
    }

    const parsed = openAiResponse.safeParse(body)
    if (!parsed.success) throw new AiProviderUnavailableError('OpenAI', { cause: parsed.error })
    const response = parsed.data
    if (response.status !== 'completed') {
      throw new AiInvalidOutputError(response.incomplete_details?.reason ?? response.status)
    }
    const content = response.output
      .filter((item) => item.type === 'message')
      .flatMap((item) => item.content ?? [])
    if (content.some((part) => part.type === 'refusal')) throw new AiInvalidOutputError('refused')
    const text = content.find((part) => part.type === 'output_text')?.text
    if (!text) throw new AiInvalidOutputError('empty answer')

    let output: unknown
    try {
      output = JSON.parse(text)
    } catch {
      throw new AiInvalidOutputError('not JSON')
    }
    return {
      output,
      usage: {
        inputTokens: response.usage.input_tokens,
        outputTokens: response.usage.output_tokens,
      },
    }
  },
}

export const aiPlatforms: Record<AiProvider, AiPlatform> = { openai: openAiPlatform }
