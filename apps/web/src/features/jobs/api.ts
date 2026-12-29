'use client'

import {
  type ApplicationStatus,
  type DiscoverResponse,
  discoverResponseSchema,
  type ImportJobInput,
  type JobDetail,
  jobDetailSchema,
  myJobsResponseSchema,
  type UpdateJobInput,
  type UpdateTrackingInput,
} from '@rumo/contracts'
import {
  type InfiniteData,
  type QueryClient,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { z } from 'zod'
import { authedApiFetch } from '@/lib/authed-api'
import { notesDrafts } from './notes-draft'

const PAGE_SIZE = 20

export const jobKeys = {
  all: ['jobs'] as const,
  list: () => [...jobKeys.all, 'list'] as const,
  detail: (id: string) => [...jobKeys.all, 'detail', id] as const,
}

const json = (method: string, body: unknown): RequestInit => ({
  method,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
})

/** The user's jobs ("Minhas vagas"), page by page, optionally only some statuses. */
export function useJobs(statuses: ApplicationStatus[] = []) {
  const statusKey = statuses.join(',')
  return useInfiniteQuery({
    queryKey: [...jobKeys.list(), statusKey],
    queryFn: ({ pageParam }) => {
      const params = new URLSearchParams({ limit: String(PAGE_SIZE) })
      if (statusKey) params.set('status', statusKey)
      if (pageParam) params.set('cursor', pageParam)
      return authedApiFetch(`/jobs?${params}`, myJobsResponseSchema)
    },
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => lastPage.nextCursor,
    placeholderData: (previous) => previous, // keep the list while another status loads
  })
}

/** Changes the application: status (kept in the history), notes, applied date. */
export function useUpdateTracking(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: UpdateTrackingInput) =>
      authedApiFetch(`/jobs/${id}/tracking`, jobDetailSchema, json('PATCH', input)),
    onSuccess: (job, input) => {
      queryClient.setQueryData(jobKeys.detail(job.id), job)
      // Here, not in the field: it may be gone (another job was opened) when the answer arrives.
      if (input.notes !== undefined) notesDrafts.saved(job.id, input.notes ?? '')
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: jobKeys.list() }),
        queryClient.invalidateQueries({ queryKey: ['discover'] }),
      ])
    },
  })
}

/**
 * Jobs found by the user's saved searches ("Descobrir"), page by page, with filters (the
 * query string for GET /discover). Each filter combination is its own cached list.
 */
export function useDiscover(filters: URLSearchParams = new URLSearchParams()) {
  const filterKey = filters.toString()
  return useInfiniteQuery({
    queryKey: ['discover', filterKey],
    queryFn: ({ pageParam }) => {
      const params = new URLSearchParams(filterKey)
      params.set('limit', String(PAGE_SIZE))
      if (pageParam) params.set('cursor', pageParam)
      return authedApiFetch(`/discover?${params}`, discoverResponseSchema)
    },
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => lastPage.nextCursor,
    // Keep showing the current list while a new filter loads (no flash of the skeleton).
    placeholderData: (previous) => previous,
  })
}

export function useJob(id: string) {
  return useQuery({
    queryKey: jobKeys.detail(id),
    queryFn: () => authedApiFetch(`/jobs/${id}`, jobDetailSchema),
  })
}

/** Caches the returned job and refreshes the list after any change. */
function useJobMutation<TVariables>(mutationFn: (variables: TVariables) => Promise<JobDetail>) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn,
    onSuccess: (job) => {
      queryClient.setQueryData(jobKeys.detail(job.id), job)
      return queryClient.invalidateQueries({ queryKey: jobKeys.list() })
    },
  })
}

export function useImportJob() {
  return useJobMutation((input: ImportJobInput) =>
    authedApiFetch('/jobs/import', jobDetailSchema, json('POST', input)),
  )
}

export function useUpdateJob(id: string) {
  return useJobMutation((input: UpdateJobInput) =>
    authedApiFetch(`/jobs/${id}`, jobDetailSchema, json('PATCH', input)),
  )
}

/** Adds a discovered job to "Minhas vagas". */
export function useSaveJob(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => authedApiFetch(`/jobs/${id}/save`, jobDetailSchema, { method: 'POST' }),
    onSuccess: (job) => {
      queryClient.setQueryData(jobKeys.detail(job.id), job)
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: jobKeys.list() }),
        queryClient.invalidateQueries({ queryKey: ['discover'] }),
      ])
    },
  })
}

type DiscoverPages = InfiniteData<DiscoverResponse, string | null>

/** Takes a job out of every cached "Descobrir" list right away (before the API answers). */
function removeFromDiscoverLists(queryClient: QueryClient, jobId: string) {
  queryClient.setQueriesData<DiscoverPages>({ queryKey: ['discover'] }, (data) => {
    if (!data) return data
    const had = data.pages.some((page) => page.items.some((item) => item.id === jobId))
    if (!had) return data
    return {
      ...data,
      pages: data.pages.map((page) => ({
        ...page,
        items: page.items.filter((item) => item.id !== jobId),
        total: Math.max(0, page.total - 1),
      })),
    }
  })
}

/** "Descartar": hides the job from "Descobrir" (even if the searches find it again). */
export function useDismissJob(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => authedApiFetch(`/jobs/${id}/dismiss`, z.null(), { method: 'POST' }),
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: ['discover'] })
      removeFromDiscoverLists(queryClient, id)
    },
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ['discover'] }),
        queryClient.invalidateQueries({ queryKey: jobKeys.detail(id) }),
      ]),
  })
}

/** Undoes "Descartar": the job shows in "Descobrir" again. */
export function useRestoreJob(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => authedApiFetch(`/jobs/${id}/dismiss`, z.null(), { method: 'DELETE' }),
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: ['discover'] })
      removeFromDiscoverLists(queryClient, id) // leaves the "Descartadas" view
    },
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ['discover'] }),
        queryClient.invalidateQueries({ queryKey: jobKeys.detail(id) }),
      ]),
  })
}

/** Removes the job from "Minhas vagas" (it stays in "Descobrir" if a search found it). */
export function useRemoveJob(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => authedApiFetch(`/jobs/${id}`, z.null(), { method: 'DELETE' }),
    onSuccess: () => {
      notesDrafts.discard(id) // the notes went with the job
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: jobKeys.detail(id) }),
        queryClient.invalidateQueries({ queryKey: jobKeys.list() }),
        queryClient.invalidateQueries({ queryKey: ['discover'] }),
      ])
    },
  })
}
