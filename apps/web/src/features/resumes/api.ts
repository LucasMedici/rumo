'use client'

import {
  type GenerateResumeInput,
  type ResumeListResponse,
  resumeListResponseSchema,
  resumeSchema,
} from '@rumo/contracts'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import { authedApiFetch } from '@/lib/authed-api'

export const resumeKeys = {
  all: ['resumes'] as const,
  list: (jobId?: string) => ['resumes', 'list', jobId ?? 'all'] as const,
  detail: (id: string) => ['resumes', 'detail', id] as const,
}

/** The user's resumes, newest first; with `jobId`, only that job's versions. */
export function useResumes(jobId?: string) {
  return useQuery({
    queryKey: resumeKeys.list(jobId),
    queryFn: () =>
      authedApiFetch(
        jobId ? `/resumes?jobId=${encodeURIComponent(jobId)}` : '/resumes',
        resumeListResponseSchema,
      ),
  })
}

export function useResume(id: string) {
  return useQuery({
    queryKey: resumeKeys.detail(id),
    queryFn: () => authedApiFetch(`/resumes/${encodeURIComponent(id)}`, resumeSchema),
    // A resume never changes after it is generated.
    staleTime: Number.POSITIVE_INFINITY,
    retry: false,
  })
}

/** Generates a new version for a job (charged to the user's AI account). */
export function useGenerateResume() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: GenerateResumeInput) =>
      authedApiFetch('/resumes', resumeSchema, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      }),
    onSuccess: (resume) => {
      queryClient.setQueryData(resumeKeys.detail(resume.id), resume)
      queryClient.invalidateQueries({ queryKey: ['resumes', 'list'] })
    },
  })
}

export function useDeleteResume() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) =>
      authedApiFetch(`/resumes/${encodeURIComponent(id)}`, z.null(), { method: 'DELETE' }),
    onSuccess: (_, id) => {
      queryClient.removeQueries({ queryKey: resumeKeys.detail(id) })
      for (const [key] of queryClient.getQueriesData<ResumeListResponse>({
        queryKey: ['resumes', 'list'],
      })) {
        queryClient.setQueryData<ResumeListResponse>(key, (current) =>
          current ? { items: current.items.filter((item) => item.id !== id) } : current,
        )
      }
    },
  })
}
