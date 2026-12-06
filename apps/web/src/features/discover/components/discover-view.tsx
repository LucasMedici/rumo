'use client'

import type { JobSummary } from '@rumo/contracts'
import { ArrowLeft, Search, Telescope } from 'lucide-react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useDiscover, useJob, useRestoreJob } from '@/features/jobs/api'
import { JobDetail } from '@/features/jobs/components/job-detail'
import { JobDetailSkeleton } from '@/features/jobs/components/job-detail-view'
import { useLatestBatch } from '@/features/searches/api'
import { RunSearchesButton } from '@/features/searches/components/run-searches-button'
import { SearchProgress } from '@/features/searches/components/search-progress'
import { useMediaQuery } from '@/lib/use-media-query'
import {
  activeFilterCount,
  discoverApiParams,
  EMPTY_FILTERS,
  type DiscoverFilters as Filters,
  filtersFromParams,
  filtersToParams,
} from '../filters'
import { FilterBar, SortMenu } from './discover-filters'
import { DiscoverItem } from './discover-item'

/**
 * Desktop: the page fits the viewport (minus the layout's top bar and padding, 6rem) and only the
 * two columns scroll. The columns take whatever height is left, with or without the progress panel.
 */
const PAGE_HEIGHT = 'lg:h-[calc(100dvh-6rem)]'

/**
 * "Descobrir": jobs found by the user's saved searches. Desktop: list + detail side by side
 * (the selected job lives in the URL: ?job=<id>). Mobile: list, and the detail full screen.
 */
export function DiscoverView() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const selectedId = searchParams.get('job')
  const isDesktop = useMediaQuery('(min-width: 1024px)')
  const newSince = useLatestBatch().data?.startedAt ?? null
  const filters = useMemo(() => filtersFromParams(searchParams), [searchParams])
  const filtering = activeFilterCount(filters) > 0
  const {
    data,
    isPending,
    isError,
    isPlaceholderData,
    refetch,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
  } = useDiscover(discoverApiParams(filters, newSince))
  const jobs = data?.pages.flatMap((page) => page.items) ?? []
  const total = data?.pages[0]?.total ?? 0
  const skillCounts = data?.pages[0]?.skillCounts ?? []
  const firstId = jobs[0]?.id

  /** Same page with other params (filters stay in the URL; the selected job is `job`). */
  const urlWith = useCallback(
    (change: (params: URLSearchParams) => void) => {
      const params = new URLSearchParams(searchParams)
      change(params)
      const query = params.toString()
      return query ? `/discover?${query}` : '/discover'
    },
    [searchParams],
  )
  const jobHref = (id: string) => urlWith((params) => params.set('job', id))

  // "Descartar": offer "Desfazer" for a moment; if it was the open job, open the next one.
  const [dismissed, setDismissed] = useState<Pick<JobSummary, 'id' | 'title'> | null>(null)
  const closeNotice = useCallback(() => setDismissed(null), [])
  const handleDismissed = (job: Pick<JobSummary, 'id' | 'title'>) => {
    setDismissed(job)
    if (job.id === selectedId) {
      const next = jobs.find((item) => item.id !== job.id)
      router.replace(
        urlWith((params) => (next ? params.set('job', next.id) : params.delete('job'))),
        { scroll: false },
      )
    }
  }

  // New filters: drop the selected job, so the first result gets selected.
  const setFilters = useCallback(
    (next: Filters) => {
      const query = filtersToParams(next, searchParams, { drop: ['job'] }).toString()
      router.replace(query ? `/discover?${query}` : '/discover', { scroll: false })
    },
    [router, searchParams],
  )

  // Desktop: open the first job when nothing is selected yet.
  useEffect(() => {
    if (isDesktop && !selectedId && firstId) {
      router.replace(
        urlWith((params) => params.set('job', firstId)),
        { scroll: false },
      )
    }
  }, [isDesktop, selectedId, firstId, router, urlWith])

  if (!isDesktop && selectedId) {
    return (
      <div className="mx-auto grid max-w-3xl gap-6">
        <div>
          <Link
            href={urlWith((params) => params.delete('job'))}
            scroll={false}
            className="inline-flex items-center gap-1 text-muted-foreground text-sm hover:text-foreground"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            Descobrir
          </Link>
        </div>
        <DetailPanel
          id={selectedId}
          onDismissed={(job) => {
            // Mobile: back to the list, with "Desfazer" on top.
            setDismissed(job)
            router.replace(
              urlWith((params) => params.delete('job')),
              { scroll: false },
            )
          }}
        />
      </div>
    )
  }

  return (
    // min-w-0: long lines (progress panel, titles) can't widen the page.
    <div className={`flex min-w-0 flex-col gap-4 ${PAGE_HEIGHT}`}>
      <div className="flex shrink-0 flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-balance font-semibold text-2xl tracking-tight">Descobrir</h1>
          <p className="text-muted-foreground text-sm">Vagas que as suas buscas encontraram.</p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="lg"
            render={<Link href="/searches" />}
            nativeButton={false}
          >
            <Search aria-hidden="true" />
            Filtros de busca
          </Button>
          <RunSearchesButton />
        </div>
      </div>

      <SearchProgress />

      {filtering || jobs.length > 0 ? (
        <FilterBar
          filters={filters}
          onChange={setFilters}
          skillCounts={skillCounts}
          hasLatestSearch={Boolean(newSince)}
        />
      ) : null}

      {isPending ? (
        <ListSkeleton />
      ) : isError ? (
        <div className="rounded-xl border border-dashed p-8 text-center">
          <p className="text-muted-foreground text-sm">Não foi possível carregar as vagas.</p>
          <Button variant="outline" size="sm" className="mt-3" onClick={() => refetch()}>
            Tentar de novo
          </Button>
        </div>
      ) : jobs.length === 0 ? (
        filtering ? (
          <NoMatches onClear={() => setFilters({ ...EMPTY_FILTERS, sort: filters.sort })} />
        ) : (
          <EmptyState />
        )
      ) : (
        <div className="grid min-h-0 min-w-0 flex-1 gap-6 lg:grid-cols-[minmax(320px,2fr)_minmax(0,3fr)] lg:grid-rows-[minmax(0,1fr)]">
          {/* min-w-0: grid items default to their content width, so long titles would overflow. */}
          <div
            // minmax(0, 1fr): no item (long title, "Descartada" notice) can widen the column.
            // relative: absolutely positioned bits (sr-only texts) stay inside the scrolling column;
            // otherwise they stretch the page below the screen and the whole page scrolls.
            className={`relative grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-3 transition-opacity lg:overflow-y-auto lg:pr-2 ${isPlaceholderData ? 'opacity-60' : ''}`}
          >
            {dismissed ? (
              <DismissedNotice key={dismissed.id} job={dismissed} onClose={closeNotice} />
            ) : null}
            <div className="flex items-center justify-between gap-2">
              <p className="text-muted-foreground text-xs tabular-nums" aria-live="polite">
                {total} {total === 1 ? 'vaga' : 'vagas'}
                {filtering ? ' com esses filtros' : ''}
              </p>
              <SortMenu
                value={filters.sort}
                onChange={(sort) => setFilters({ ...filters, sort })}
                canSortByMatch={jobs.some((job) => job.match !== null)}
              />
            </div>
            <ul className="grid min-w-0 gap-3" aria-label="Vagas encontradas">
              {jobs.map((job) => (
                <li key={job.id} className="min-w-0">
                  <DiscoverItem
                    job={job}
                    selected={isDesktop && job.id === selectedId}
                    newSince={newSince}
                    href={jobHref(job.id)}
                    onDismissed={handleDismissed}
                  />
                </li>
              ))}
            </ul>
            {hasNextPage ? (
              <Button
                variant="outline"
                className="justify-self-center"
                onClick={() => fetchNextPage()}
                disabled={isFetchingNextPage}
              >
                {isFetchingNextPage ? 'Carregando…' : 'Carregar mais'}
              </Button>
            ) : null}
          </div>

          {isDesktop ? (
            <section
              aria-label="Vaga selecionada"
              className="relative min-w-0 overflow-y-auto rounded-xl border bg-background p-6"
            >
              {selectedId ? (
                <DetailPanel id={selectedId} onDismissed={handleDismissed} />
              ) : (
                <JobDetailSkeleton />
              )}
            </section>
          ) : null}
        </div>
      )}
    </div>
  )
}

/** "Vaga descartada · Desfazer", for a few seconds after "Descartar". */
function DismissedNotice({
  job,
  onClose,
}: {
  job: Pick<JobSummary, 'id' | 'title'>
  onClose: () => void
}) {
  const restoreJob = useRestoreJob(job.id)
  useEffect(() => {
    const timer = setTimeout(onClose, 8_000)
    return () => clearTimeout(timer)
  }, [onClose])

  return (
    <output className="fade-in slide-in-from-top-1 flex min-w-0 animate-in items-center justify-between gap-3 rounded-lg border bg-card px-3 py-2 text-sm">
      <span className="min-w-0 truncate">
        <span className="text-muted-foreground">Descartada:</span> {job.title}
      </span>
      <Button
        variant="ghost"
        size="sm"
        className="shrink-0"
        disabled={restoreJob.isPending}
        onClick={() => {
          restoreJob.mutate()
          onClose()
        }}
      >
        Desfazer
      </Button>
    </output>
  )
}

function DetailPanel({
  id,
  onDismissed,
}: {
  id: string
  onDismissed: (job: Pick<JobSummary, 'id' | 'title'>) => void
}) {
  const { data: job, isPending, isError } = useJob(id)
  if (isPending) return <JobDetailSkeleton />
  if (isError) {
    return (
      <p className="text-muted-foreground text-sm">
        Não foi possível abrir esta vaga. Ela pode ter saído das suas buscas.
      </p>
    )
  }
  // Removing from "Minhas vagas" keeps the job here (a search found it): stay on the panel.
  return <JobDetail job={job} onRemoved={() => undefined} onDismissed={() => onDismissed(job)} />
}

function NoMatches({ onClear }: { onClear: () => void }) {
  return (
    <div className="flex flex-col items-center rounded-xl border border-dashed px-6 py-14 text-center">
      <h2 className="font-medium">Nenhuma vaga com esses filtros</h2>
      <p className="mt-1 max-w-sm text-muted-foreground text-sm">
        Tente tirar algum filtro ou buscar por outra palavra.
      </p>
      <Button variant="outline" className="mt-5" onClick={onClear}>
        Limpar filtros
      </Button>
    </div>
  )
}

function EmptyState() {
  return (
    <div className="flex flex-col items-center rounded-xl border border-dashed px-6 py-14 text-center">
      <div className="rounded-full bg-muted p-3">
        <Telescope className="size-5 text-muted-foreground" aria-hidden="true" />
      </div>
      <h2 className="mt-4 font-medium">Nenhuma vaga encontrada ainda</h2>
      <p className="mt-1 max-w-sm text-muted-foreground text-sm">
        Clique em “Buscar vagas” para o Rumo procurar com as suas buscas, ou crie uma busca nova
        dizendo o cargo e onde procurar.
      </p>
      <Button className="mt-5" render={<Link href="/searches" />} nativeButton={false}>
        <Search aria-hidden="true" />
        Ir para Filtros de busca
      </Button>
    </div>
  )
}

function ListSkeleton() {
  return (
    <ul className="grid gap-3 lg:max-w-[40%]" aria-busy="true" aria-label="Carregando vagas">
      {[0, 1, 2, 3].map((item) => (
        <li key={item} className="rounded-xl border p-4">
          <Skeleton className="h-5 w-2/3" />
          <Skeleton className="mt-2 h-4 w-1/3" />
          <Skeleton className="mt-3 h-3 w-1/2" />
        </li>
      ))}
    </ul>
  )
}
