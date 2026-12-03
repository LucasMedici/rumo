'use client'

import { companyBoardListResponseSchema } from '@rumo/contracts'
import { useQuery } from '@tanstack/react-query'
import { authedApiFetch } from '@/lib/authed-api'

export const companyKeys = { all: ['company-boards'] as const }

/**
 * The user's companies (career sites). The search form offers the active ones; new ones are
 * found automatically by "Buscar vagas" (Hacker News "Who is hiring").
 */
export function useCompanyBoards() {
  return useQuery({
    queryKey: companyKeys.all,
    queryFn: () => authedApiFetch('/company-boards', companyBoardListResponseSchema),
  })
}
