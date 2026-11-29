'use client'

import { cleanupPreviewSchema, cleanupResultSchema, storageSummarySchema } from '@rumo/contracts'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { authedApiFetch } from '@/lib/authed-api'

export const storageKeys = {
  summary: ['storage'] as const,
  preview: ['storage', 'cleanup-preview'] as const,
}

/** Database usage. Changes only when searches run or data is cleaned: no need to poll fast. */
export function useStorage() {
  return useQuery({
    queryKey: storageKeys.summary,
    queryFn: () => authedApiFetch('/storage', storageSummarySchema),
    staleTime: 60_000,
  })
}

/** What "free up space" would remove (only fetched while the confirmation is open). */
export function useCleanupPreview(enabled: boolean) {
  return useQuery({
    queryKey: storageKeys.preview,
    queryFn: () => authedApiFetch('/storage/cleanup', cleanupPreviewSchema),
    enabled,
    staleTime: 0,
  })
}

export function useCleanup() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => authedApiFetch('/storage/cleanup', cleanupResultSchema, { method: 'POST' }),
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: storageKeys.summary }),
        // Removed jobs leave "Descobrir" and the searches' counters.
        queryClient.invalidateQueries({ queryKey: ['discover'] }),
        queryClient.invalidateQueries({ queryKey: ['feeds'] }),
      ]),
  })
}
