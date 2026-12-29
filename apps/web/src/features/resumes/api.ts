'use client'

import {
  type GenerateResumeInput,
  type Resume,
  type ResumeListResponse,
  resumeCheckSchema,
  resumeListResponseSchema,
  resumeSchema,
  type UpdateResumeInput,
} from '@rumo/contracts'
import {
  type QueryClient,
  useMutation,
  useMutationState,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { z } from 'zod'
import { authedApiDownload, authedApiFetch } from '@/lib/authed-api'
import { type JobGeneration, jobGeneration } from './job-resume-state'
import { pdfFileName } from './resume-draft'

export const resumeKeys = {
  all: ['resumes'] as const,
  list: (jobId?: string) => ['resumes', 'list', jobId ?? 'all'] as const,
  detail: (id: string) => ['resumes', 'detail', id] as const,
  check: (id: string) => ['resumes', 'check', id] as const,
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
    retry: false,
  })
}

/** Puts what the API answered on screen, and refreshes the lists. */
function keepResume(queryClient: QueryClient, resume: Resume) {
  queryClient.setQueryData(resumeKeys.detail(resume.id), resume)
  queryClient.invalidateQueries({ queryKey: ['resumes', 'list'] })
}

/** Saves the edited content; the resume is a draft again. */
export function useUpdateResume(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: UpdateResumeInput) =>
      authedApiFetch(`/resumes/${encodeURIComponent(id)}`, resumeSchema, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      }),
    onSuccess: (resume) => keepResume(queryClient, resume),
  })
}

/** "Voltar ao original" and "Finalizar" (both answer with the resume). */
function useResumeAction(action: 'restore' | 'finalize') {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) =>
      authedApiFetch(`/resumes/${encodeURIComponent(id)}/${action}`, resumeSchema, {
        method: 'POST',
      }),
    onSuccess: (resume) => keepResume(queryClient, resume),
  })
}
export const useRestoreResume = () => useResumeAction('restore')
export const useFinalizeResume = () => useResumeAction('finalize')

/** What the user wrote that the profile doesn't have; asked again each time it is opened. */
export function useResumeCheck(id: string, enabled: boolean) {
  return useQuery({
    queryKey: resumeKeys.check(id),
    queryFn: () => authedApiFetch(`/resumes/${encodeURIComponent(id)}/check`, resumeCheckSchema),
    enabled,
    staleTime: 0,
    gcTime: 0,
    retry: false,
  })
}

/** Downloads the PDF of a finalized resume. */
export function useDownloadResume() {
  return useMutation({
    mutationFn: async (resume: Resume) => {
      const pdf = await authedApiDownload(`/resumes/${encodeURIComponent(resume.id)}/pdf`)
      const url = URL.createObjectURL(pdf)
      const link = document.createElement('a')
      link.href = url
      link.download = pdfFileName(resume)
      link.click()
      // The browser has to start reading the file before it is released.
      setTimeout(() => URL.revokeObjectURL(url), 60_000)
    },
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
    onSuccess: (resume) => keepResume(queryClient, resume),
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
