import { errorResponseSchema } from '@rumo/contracts'
import type { z } from 'zod'
import { publicEnv } from './env'

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly code: string,
    public readonly details?: unknown,
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

type ApiInit = RequestInit & { accessToken?: string }

const send = (path: string, accept: string, { accessToken, ...init }: ApiInit) =>
  fetch(new URL(path, publicEnv.NEXT_PUBLIC_API_URL), {
    ...init,
    headers: {
      Accept: accept,
      ...(accessToken && { Authorization: `Bearer ${accessToken}` }),
      ...init.headers,
    },
  })

function errorFrom(status: number, body: unknown): ApiError {
  const parsed = errorResponseSchema.safeParse(body)
  if (!parsed.success)
    return new ApiError(`Request failed with status ${status}`, status, 'UNKNOWN')
  const { code, message, details } = parsed.data.error
  return new ApiError(message, status, code, details)
}

/**
 * Calls the Rumo API and validates the response body against a shared contract schema,
 * so the UI never works with data that doesn't match the contract.
 */
export async function apiFetch<TSchema extends z.ZodType>(
  path: string,
  schema: TSchema,
  init: ApiInit = {},
): Promise<z.infer<TSchema>> {
  const response = await send(path, 'application/json', init)
  const body: unknown = await response.json().catch(() => null)

  if (!response.ok) throw errorFrom(response.status, body)

  return schema.parse(body)
}

/** Downloads a file from the Rumo API. */
export async function apiDownload(path: string, init: ApiInit = {}): Promise<Blob> {
  const response = await send(path, '*/*', init)
  if (!response.ok) throw errorFrom(response.status, await response.json().catch(() => null))
  return response.blob()
}
