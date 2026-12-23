'use client'

import {
  type GenerateResumeInput,
  type ResumeListResponse,
  resumeListResponseSchema,
  resumeSchema,
} from '@rumo/contracts'
import { useMutation, useMutationState, useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import { authedApiFetch } from '@/lib/authed-api'
import { type JobGeneration, jobGeneration } from './job-resume-state'

export const resumeKeys = {
  all: ['resumes'] as const,
  list: (jobId?: string) => ['resumes', 'list', jobId ?? 'all'] as const,
  detail: (id: string) => ['resumes', 'detail', id] as const,
  generate: ['resumes', 'generate'] as const,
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
    mutationKey: resumeKeys.generate,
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

/**
 * A job's generation, whichever component started it: it is still known after leaving the job and
 * coming back, so the same resume isn't asked for (and charged) twice.
 */
export function useJobGeneration(jobId: string | null): JobGeneration {
  const attempts = useMutationState({
    filters: { mutationKey: resumeKeys.generate },
    select: ({ state }) => ({
      jobId: (state.variables as GenerateResumeInput | undefined)?.jobId ?? null,
      pending: state.status === 'pending',
      error: state.error as unknown,
    }),
  })
  return jobGeneration(attempts, jobId)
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
