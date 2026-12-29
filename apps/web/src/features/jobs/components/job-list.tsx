'use client'

import { type ApplicationStatus, applicationStatuses } from '@rumo/contracts'
import { Briefcase, Plus } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'
import { useJobs } from '../api'
import { APPLICATION_STATUS_LABELS } from '../tracking'
import { JobCard } from './job-card'

export function JobList() {
  const [status, setStatus] = useState<ApplicationStatus | null>(null)
  const {
    data,
    isPending,
    isError,
    isPlaceholderData,
    refetch,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
  } = useJobs(status ? [status] : [])

  if (isPending) return <JobListSkeleton />

  if (isError) {
    return (
      <div className="rounded-xl border border-dashed p-8 text-center">
        <p className="text-muted-foreground text-sm">Não foi possível carregar suas vagas.</p>
        <Button variant="outline" size="sm" className="mt-3" onClick={() => refetch()}>
          Tentar de novo
        </Button>
      </div>
    )
  }

  const jobs = data.pages.flatMap((page) => page.items)
  const counts = data.pages[0]?.counts
  const total = counts ? Object.values(counts).reduce((sum, count) => sum + count, 0) : 0

  if (total === 0) {
    return (
      <div className="flex flex-col items-center rounded-xl border border-dashed px-6 py-14 text-center">
        <div className="rounded-full bg-muted p-3">
          <Briefcase className="size-5 text-muted-foreground" aria-hidden="true" />
        </div>
        <h2 className="mt-4 font-medium">Nenhuma vaga por aqui ainda</h2>
        <p className="mt-1 max-w-sm text-muted-foreground text-sm">
          Encontrou uma vaga interessante no LinkedIn, na Gupy ou em qualquer site? Importe para
          organizar tudo em um só lugar.
        </p>
        <Button className="mt-5" render={<Link href="/jobs/new" />} nativeButton={false}>
          <Plus aria-hidden="true" />
          Importar primeira vaga
        </Button>
      </div>
    )
  }

  return (
    <div className="grid grid-cols-1 gap-3">
      <StatusChips counts={counts} total={total} value={status} onChange={setStatus} />
      <ul
        className={cn(
          'grid grid-cols-1 gap-3 transition-opacity',
          isPlaceholderData && 'opacity-60',
        )}
      >
        {jobs.map((job) => (
          <li key={job.id}>
            <JobCard job={job} />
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
  )
}

/** "Todas (12) · Salva (5) · Candidatei (4)…": only the statuses that have jobs. */
function StatusChips({
  counts,
  total,
  value,
  onChange,
}: {
  counts: Record<ApplicationStatus, number> | undefined
  total: number
  value: ApplicationStatus | null
  onChange: (value: ApplicationStatus | null) => void
}) {
  const options = applicationStatuses.filter(
    (status) => (counts?.[status] ?? 0) > 0 || status === value,
  )
  const chip = (active: boolean) =>
    cn(
      'shrink-0 rounded-full border px-3 py-1 text-sm transition-colors',
      active
        ? 'border-primary/60 bg-accent text-accent-foreground'
        : 'text-muted-foreground hover:bg-muted hover:text-foreground',
    )

  return (
    <fieldset className="-mx-1 flex min-w-0 gap-2 overflow-x-auto px-1 pb-1">
      <legend className="sr-only">Filtrar por status</legend>
      <button
        type="button"
        className={chip(value === null)}
        aria-pressed={value === null}
        onClick={() => onChange(null)}
      >
        Todas <span className="tabular-nums opacity-70">{total}</span>
      </button>
      {options.map((status) => (
        <button
          key={status}
          type="button"
          className={chip(value === status)}
          aria-pressed={value === status}
          onClick={() => onChange(value === status ? null : status)}
        >
          {APPLICATION_STATUS_LABELS[status]}{' '}
          <span className="tabular-nums opacity-70">{counts?.[status] ?? 0}</span>
        </button>
      ))}
    </fieldset>
  )
}

function JobListSkeleton() {
  return (
    <ul className="grid gap-3" aria-busy="true" aria-label="Carregando vagas">
      {[0, 1, 2].map((item) => (
        <li key={item} className="rounded-xl border p-4">
          <Skeleton className="h-5 w-2/3" />
          <Skeleton className="mt-2 h-4 w-1/3" />
          <Skeleton className="mt-4 h-4 w-1/2" />
        </li>
      ))}
    </ul>
  )
}
