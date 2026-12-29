'use client'

import type { z } from 'zod'
import { createAccountGuard } from './account-guard'
import { ApiError, apiDownload, apiFetch } from './api-client'
import { forceReload } from './forced-reload'
import { createSupabaseBrowserClient } from './supabase/client'

const accountGuard = createAccountGuard()

/** The access token of the account on screen. */
async function currentAccessToken(): Promise<string> {
  const supabase = createSupabaseBrowserClient()
  const { data } = await supabase.auth.getSession()
  const accessToken = data.session?.access_token
  if (!data.session || !accessToken) throw new ApiError('Not signed in', 401, 'UNAUTHORIZED')
  if (!accountGuard.accepts(data.session.user.id)) {
    // Nothing is sent: what is on screen belongs to the previous account.
    forceReload()
    throw new ApiError('The signed-in account changed', 401, 'ACCOUNT_CHANGED')
  }
  return accessToken
}

/** Calls the API on behalf of the signed-in user (adds the current access token). */
export async function authedApiFetch<TSchema extends z.ZodType>(
  path: string,
  schema: TSchema,
  init?: RequestInit,
): Promise<z.infer<TSchema>> {
  return apiFetch(path, schema, { ...init, accessToken: await currentAccessToken() })
}

/** Downloads a file on behalf of the signed-in user. */
export async function authedApiDownload(path: string): Promise<Blob> {
  return apiDownload(path, { accessToken: await currentAccessToken() })
}
