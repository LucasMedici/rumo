import { z } from 'zod'

// Connections to AI platforms with the user's own API key ("bring your own key"): the resumes are
// generated with it. The key goes to the API once, is stored encrypted and never comes back.

/** Platforms Rumo can use today (more later: Anthropic, Google, DeepSeek, OpenRouter). */
export const aiProviders = ['openai'] as const
export const aiProviderSchema = z.enum(aiProviders)
export type AiProvider = z.infer<typeof aiProviderSchema>

/** PUT /ai/connections/:provider — tests the key with the platform, then saves it. */
export const saveAiConnectionSchema = z.object({
  apiKey: z
    .string()
    .trim()
    .min(20)
    .max(400)
    .regex(/^[\x21-\x7e]+$/, { message: 'An API key has no spaces or special characters' }),
})
export type SaveAiConnectionInput = z.infer<typeof saveAiConnectionSchema>

/** PATCH /ai/connections/:provider — the model used for the resumes. */
export const updateAiConnectionSchema = z.object({ model: z.string().trim().min(1).max(100) })
export type UpdateAiConnectionInput = z.infer<typeof updateAiConnectionSchema>

/**
 * A model the key can use. No "recommended"/"cheapest" labels: the platforms don't publish prices
 * through their APIs and names don't tell them (OpenAI moved from "mini/nano" to tiers like Luna
 * and Astra), so labels guessed from names were wrong. The real cost of each resume is shown from
 * the tokens the platform reports.
 */
export const aiModelSchema = z.object({ id: z.string() })
export type AiModel = z.infer<typeof aiModelSchema>

export const aiConnectionSchema = z.object({
  provider: aiProviderSchema,
  /** The key's start and end only ("sk-proj-…a1b2"): the key itself never leaves the API. */
  keyHint: z.string(),
  /** Chosen model; null until the user picks one (Rumo never picks for them). */
  model: z.string().nullable(),
  /** Last time the platform accepted the key. */
  verifiedAt: z.iso.datetime(),
})
export type AiConnection = z.infer<typeof aiConnectionSchema>

/** GET /ai/connections */
export const aiConnectionsResponseSchema = z.object({
  /** False when the server has no encryption key set (keys can't be saved). */
  available: z.boolean(),
  connections: z.array(aiConnectionSchema),
})
export type AiConnectionsResponse = z.infer<typeof aiConnectionsResponseSchema>

/** PUT /ai/connections/:provider and GET /ai/connections/:provider/models */
export const aiConnectionWithModelsSchema = z.object({
  connection: aiConnectionSchema,
  /** Text models the key can use, the newest first. */
  models: z.array(aiModelSchema),
})
export type AiConnectionWithModels = z.infer<typeof aiConnectionWithModelsSchema>
