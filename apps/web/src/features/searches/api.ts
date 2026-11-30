'use client'

import {
  type CreateSearchInput,
  latestBatchResponseSchema,
  type SearchBatch,
  type StartSearchBatchInput,
  searchBatchSchema,
  searchListResponseSchema,
  searchSchema,
  type UpdateSearchInput,
} from '@rumo/contracts'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef } from 'react'
import { z } from 'zod'
import { authedApiFetch } from '@/lib/authed-api'

export const searchKeys = {
  all: ['searches'] as const,
  latestBatch: ['searches', 'runs', 'latest'] as const,
  /** Mutation key: the progress panel reads the start error from anywhere on the page. */
  start: ['searches', 'runs', 'start'] as const,
}

const json = (method: string, body: unknown): RequestInit => ({
  method,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
})

/** The user's saved searches. */
export function useSearches() {
  return useQuery({
    queryKey: searchKeys.all,
    queryFn: async () => (await authedApiFetch('/searches', searchListResponseSchema)).items,
  })
}

function useSearchMutation<TVariables, TResult>(
  mutationFn: (variables: TVariables) => Promise<TResult>,
) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn,
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: searchKeys.all }),
        // "Descobrir" shows only the jobs of active searches: pausing one changes it.
        queryClient.invalidateQueries({ queryKey: ['discover'] }),
      ]),
  })
}

export function useCreateSearch() {
  return useSearchMutation((input: CreateSearchInput) =>
    authedApiFetch('/searches', searchSchema, json('POST', input)),
  )
}

export function useUpdateSearch(id: string) {
  return useSearchMutation((input: UpdateSearchInput) =>
    authedApiFetch(`/searches/${id}`, searchSchema, json('PATCH', input)),
  )
}

export function useDeleteSearch(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => authedApiFetch(`/searches/${id}`, z.null(), { method: 'DELETE' }),
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: searchKeys.all }),
        // The jobs only this search found leave "Descobrir".
        queryClient.invalidateQueries({ queryKey: ['discover'] }),
      ]),
  })
}

/** The latest "Buscar vagas" batch. Polls every second while it runs. */
export function useLatestBatch() {
  const query = useQuery({
    queryKey: searchKeys.latestBatch,
    queryFn: async () =>
      (await authedApiFetch('/searches/runs/latest', latestBatchResponseSchema)).batch,
    refetchInterval: (q) => (q.state.data?.status === 'running' ? 1_000 : false),
  })
  useRefreshWhenBatchFinishes(query.data)
  return query
}

/** "Buscar vagas" (all enabled searches) or "Buscar agora" (one search). */
export function useStartBatch() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationKey: searchKeys.start,
    mutationFn: (input: StartSearchBatchInput = {}) =>
      authedApiFetch('/searches/runs', searchBatchSchema, json('POST', input)),
    onSuccess: (batch) => {
      // Start polling right away with the batch the API returned.
      queryClient.setQueryData(searchKeys.latestBatch, batch)
      void queryClient.invalidateQueries({ queryKey: searchKeys.all })
    },
  })
}

/** When a batch finishes, the job lists, the searches' counters and the storage changed. */
function useRefreshWhenBatchFinishes(batch: SearchBatch | null | undefined) {
  const queryClient = useQueryClient()
  const runningId = useRef<string | null>(null)

  useEffect(() => {
    if (batch?.status === 'running') {
      runningId.current = batch.id
      return
    }
    if (batch && runningId.current === batch.id) {
      runningId.current = null
      for (const queryKey of [['discover'], ['jobs'], searchKeys.all, ['storage']]) {
        void queryClient.invalidateQueries({ queryKey })
      }
    }
  }, [batch, queryClient])
}
