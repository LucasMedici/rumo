'use client'

import { profileSchema, type UpdateProfileInput } from '@rumo/contracts'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { authedApiFetch } from '@/lib/authed-api'

export const profileKeys = { profile: ['profile'] as const }

/** The user's profile (technologies and preferences). Changes rarely: cached for a while. */
export function useProfile() {
  return useQuery({
    queryKey: profileKeys.profile,
    queryFn: () => authedApiFetch('/profile', profileSchema),
    staleTime: 5 * 60_000,
  })
}

export function useUpdateProfile() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: UpdateProfileInput) =>
      authedApiFetch('/profile', profileSchema, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      }),
    onSuccess: (profile) => {
      queryClient.setQueryData(profileKeys.profile, profile)
      // Avoided companies leave "Descobrir" right away, and every Match Score changes.
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: ['discover'] }),
        queryClient.invalidateQueries({ queryKey: ['jobs'] }),
      ])
    },
  })
}
