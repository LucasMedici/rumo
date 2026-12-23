import { describe, expect, it, vi } from 'vitest'
import { HttpError } from '../../infra/http/http-client.js'
import {
  AiInvalidOutputError,
  AiKeyRejectedError,
  AiModelUnavailableError,
  AiProviderUnavailableError,
  AiQuotaExceededError,
} from './ai.errors.js'
import { type AiHttp, openAiPlatform } from './platforms.js'

const KEY = 'sk-proj-test-key-000000000000'
const request = {
  model: 'gpt-6-luna',
  instructions: 'rules',
  input: 'data',
  schema: { name: 'resume', schema: { type: 'object' } },
  maxOutputTokens: 4_000,
}

/** A Responses API answer (trimmed from a real one). */
function answer(text: string, status = 'completed') {
  return {
    id: 'resp_1',
    object: 'response',
    status,
    incomplete_details: status === 'incomplete' ? { reason: 'max_output_tokens' } : null,
    output: [
      { id: 'rs_1', type: 'reasoning', summary: [] },
      {
        id: 'msg_1',
        type: 'message',
        role: 'assistant',
        content: [{ type: 'output_text', text, annotations: [] }],
      },
    ],
    usage: { input_tokens: 5_120, output_tokens: 1_890, total_tokens: 7_010 },
  }
}

function httpReturning(...results: (unknown | HttpError)[]) {
  const postJson = vi.fn(async (..._args: unknown[]) => {
    const next = results.shift()
    if (next instanceof HttpError) throw next
    return next
  })
  return { http: { getJson: vi.fn(), postJson } as AiHttp, postJson }
}

const httpError = (status: number, error: Record<string, unknown>) =>
  new HttpError(`HTTP ${status}`, status, 'https://api.openai.com/v1/responses', {
    body: { error },
  })

describe('openAiPlatform.generate', () => {
  it('asks for strict JSON, without storing the data at OpenAI, and returns it with the usage', async () => {
    const { http, postJson } = httpReturning(answer('{"summary":"Olá"}'))

    const result = await openAiPlatform.generate(http, KEY, request)

    expect(result).toEqual({
      output: { summary: 'Olá' },
      usage: { inputTokens: 5_120, outputTokens: 1_890 },
    })
    const [url, body, init] = postJson.mock.calls[0] as unknown as [
      string,
      Record<string, unknown>,
      { headers: Record<string, string> },
    ]
    expect(url).toBe('https://api.openai.com/v1/responses')
    expect(body).toMatchObject({
      model: 'gpt-6-luna',
      store: false,
      max_output_tokens: 4_000,
      reasoning: { effort: 'low' },
      text: { format: { type: 'json_schema', name: 'resume', strict: true } },
    })
    expect(init.headers.Authorization).toBe(`Bearer ${KEY}`)
  })

  it('asks again without reasoning when the model has none', async () => {
    const { http, postJson } = httpReturning(
      httpError(400, {
        message: "Unsupported parameter: 'reasoning.effort' is not supported with this model.",
        param: 'reasoning.effort',
        code: 'unsupported_parameter',
      }),
      answer('{}'),
    )

    await openAiPlatform.generate(http, KEY, { ...request, model: 'gpt-4.1' })

    expect(postJson).toHaveBeenCalledTimes(2)
    expect(postJson.mock.calls[1]?.[1]).not.toHaveProperty('reasoning')
  })

  it.each([
    [httpError(401, { code: 'invalid_api_key' }), AiKeyRejectedError],
    [httpError(429, { code: 'insufficient_quota' }), AiQuotaExceededError],
    [httpError(429, { code: 'rate_limit_exceeded' }), AiProviderUnavailableError],
    [httpError(404, { code: 'model_not_found' }), AiModelUnavailableError],
    [httpError(500, {}), AiProviderUnavailableError],
    [new HttpError('Request failed: timeout', null, 'x'), AiProviderUnavailableError],
  ])('translates platform errors (%s)', async (error, expected) => {
    const { http } = httpReturning(error)
    await expect(openAiPlatform.generate(http, KEY, request)).rejects.toThrow(expected)
  })

  it('rejects answers cut short, refused or not JSON', async () => {
    const cut = httpReturning(answer('{"summ', 'incomplete'))
    await expect(openAiPlatform.generate(cut.http, KEY, request)).rejects.toThrow(
      AiInvalidOutputError,
    )

    const refused = answer('')
    refused.output[1] = {
      id: 'msg_1',
      type: 'message',
      role: 'assistant',
      content: [{ type: 'refusal', refusal: 'no', annotations: [] } as never],
    }
    await expect(
      openAiPlatform.generate(httpReturning(refused).http, KEY, request),
    ).rejects.toThrow(AiInvalidOutputError)

    await expect(
      openAiPlatform.generate(httpReturning(answer('not json')).http, KEY, request),
    ).rejects.toThrow(AiInvalidOutputError)
  })
})
