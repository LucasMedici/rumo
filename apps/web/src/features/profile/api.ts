'use client'

import { profileSchema, type UpdateProfileInput } from '@rumo/contracts'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { authedApiFetch } from '@/lib/authed-api'

export const profileKeys = { profile: ['profile'] as const }

/** The user's profile (career, technologies and preferences). Changes rarely: cached a while. */
export function useProfile() {
  return useQuery({
    queryKey: profileKeys.profile,
    queryFn: () => authedApiFetch('/profile', profileSchema),
    staleTime: 5 * 60_000,
  })
}

/** Fields that change the jobs' Match Score or which jobs show up. */
const MATCH_FIELDS = [
  'skills',
  'targetSeniorities',
  'locations',
  'workModes',
  'targetRoles',
  'blockedCompanies',
] as const

/** Saves one section of the profile: only the fields sent change. */
export function useUpdateProfile() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: UpdateProfileInput) =>
      authedApiFetch('/profile', profileSchema, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      }),
    onSuccess: (profile, input) => {
      queryClient.setQueryData(profileKeys.profile, profile)
      if (!MATCH_FIELDS.some((field) => field in input)) return
      // Avoided companies leave "Descobrir" right away, and every Match Score changes.
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: ['discover'] }),
        queryClient.invalidateQueries({ queryKey: ['jobs'] }),
      ])
    },
  })
}
