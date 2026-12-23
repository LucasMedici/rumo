'use client'

import {
  type AiConnectionsResponse,
  type AiProvider,
  aiConnectionSchema,
  aiConnectionsResponseSchema,
  aiConnectionWithModelsSchema,
  type UpdateAiConnectionInput,
} from '@rumo/contracts'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import { authedApiFetch } from '@/lib/authed-api'

export const aiKeys = {
  connections: ['ai', 'connections'] as const,
  models: (provider: AiProvider) => ['ai', 'models', provider] as const,
}

const json = (body: unknown) => ({
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
})

export function useAiConnections() {
  return useQuery({
    queryKey: aiKeys.connections,
    queryFn: () => authedApiFetch('/ai/connections', aiConnectionsResponseSchema),
  })
}

/** The models the saved key can use (asks the platform: only when the screen needs them). */
export function useAiModels(provider: AiProvider, enabled: boolean) {
  return useQuery({
    queryKey: aiKeys.models(provider),
    queryFn: () =>
      authedApiFetch(`/ai/connections/${provider}/models`, aiConnectionWithModelsSchema),
    enabled,
    staleTime: 10 * 60_000,
    retry: false,
  })
}

/** Replaces the connection in the cached list (or adds it). */
function useSetConnection() {
  const queryClient = useQueryClient()
  return (connection: z.infer<typeof aiConnectionSchema>) =>
    queryClient.setQueryData<AiConnectionsResponse>(aiKeys.connections, (current) =>
      current
        ? {
            ...current,
            connections: [
              ...current.connections.filter((entry) => entry.provider !== connection.provider),
              connection,
            ],
          }
        : current,
    )
}

/** Tests the key with the platform and saves it. */
export function useConnectAi(provider: AiProvider) {
  const queryClient = useQueryClient()
  const setConnection = useSetConnection()
  return useMutation({
    mutationFn: (apiKey: string) =>
      authedApiFetch(`/ai/connections/${provider}`, aiConnectionWithModelsSchema, {
        method: 'PUT',
        ...json({ apiKey }),
      }),
    onSuccess: (result) => {
      setConnection(result.connection)
      queryClient.setQueryData(aiKeys.models(provider), result)
    },
  })
}

/** Changes the model and/or its prices (a new model starts without prices). */
export function useUpdateAi(provider: AiProvider) {
  const setConnection = useSetConnection()
  return useMutation({
    mutationFn: (input: UpdateAiConnectionInput) =>
      authedApiFetch(`/ai/connections/${provider}`, aiConnectionSchema, {
        method: 'PATCH',
        ...json(input),
      }),
    onSuccess: setConnection,
  })
}

export function useRemoveAi(provider: AiProvider) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => authedApiFetch(`/ai/connections/${provider}`, z.null(), { method: 'DELETE' }),
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: aiKeys.models(provider) })
      queryClient.setQueryData<AiConnectionsResponse>(aiKeys.connections, (current) =>
        current
          ? {
              ...current,
              connections: current.connections.filter((entry) => entry.provider !== provider),
            }
          : current,
      )
    },
  })
}
