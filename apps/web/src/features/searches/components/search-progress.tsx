'use client'

import type { IngestionRun, SearchBatch } from '@rumo/contracts'
import { useMutationState } from '@tanstack/react-query'
import { CheckCircle2, Circle, CircleAlert, Clock, Loader2, X } from 'lucide-react'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { ApiError } from '@/lib/api-client'
import { useNow } from '@/lib/use-now'
import { cn } from '@/lib/utils'
import { searchKeys, useLatestBatch } from '../api'
import {
  batchProgress,
  batchTotals,
  currentRun,
  describeRun,
  isQueued,
  SOURCE_LABELS,
} from '../format'

/** A finished batch stays on screen for a while, until dismissed. */
const SHOW_FINISHED_FOR_MS = 15 * 60 * 1000
const DISMISSED_KEY = 'rumo:dismissed-batch'

/**
 * Progress of "Buscar vagas": which source is being fetched, what it is doing right now and,
 * at the end, how many new jobs arrived. Survives reloads (the batch lives in the API).
 */
export function SearchProgress() {
  const { data: batch } = useLatestBatch()
  const [dismissed, setDismissed] = useDismissedBatch()
  const startError = useStartError()

  if (startError) return <StartError error={startError} />
  if (!batch || batch.id === dismissed) return null
  return <BatchPanel batch={batch} onDismiss={() => setDismissed(batch.id)} />
}

/** Only rendered in the browser with data (reading the clock while prerendering is not allowed). */
function BatchPanel({ batch, onDismiss }: { batch: SearchBatch; onDismiss: () => void }) {
  const now = useNow(1_000)
  const finishedAt = batch.finishedAt ? new Date(batch.finishedAt).getTime() : null
  if (finishedAt && now.getTime() - finishedAt > SHOW_FINISHED_FOR_MS) return null

  const running = batch.status === 'running'
  const totals = batchTotals(batch)
  const current = currentRun(batch)
  const progress = batchProgress(batch)

  const live = running
    ? current
      ? `${sourceName(current)} · ${describeRun(current, now)}`
      : 'Preparando a busca e limpando vagas antigas…'
    : finishedSummary(totals)

  return (
    <section
      aria-label="Progresso da busca"
      className="fade-in slide-in-from-top-1 shrink-0 animate-in rounded-xl border bg-card p-4 duration-300"
    >
      <div className="flex items-start gap-3">
        <span
          className={cn(
            'grid size-9 shrink-0 place-items-center rounded-full',
            running ? 'bg-accent text-accent-foreground' : 'bg-secondary',
          )}
        >
          {running ? (
            <Loader2 className="size-4.5 animate-spin" aria-hidden="true" />
          ) : (
            <CheckCircle2 className="size-4.5 text-primary" aria-hidden="true" />
          )}
        </span>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3">
            <p className="font-medium">{running ? 'Buscando vagas…' : headline(totals)}</p>
            <p className="text-muted-foreground text-xs tabular-nums">
              {totals.done} de {totals.total} {totals.total === 1 ? 'fonte' : 'fontes'}
            </p>
          </div>
          {/* key: the text fades in each time it changes (new source, new page…). */}
          <p
            key={live}
            aria-live="polite"
            className="fade-in mt-0.5 animate-in truncate text-muted-foreground text-sm duration-500"
          >
            {live}
          </p>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
            <div
              className={cn(
                'h-full rounded-full bg-primary transition-[width] duration-700 ease-out',
                running && 'animate-pulse',
              )}
              style={{ width: `${Math.max(progress * 100, 4)}%` }}
            />
          </div>
        </div>

        {running ? null : (
          <Button variant="ghost" size="icon-sm" aria-label="Fechar" onClick={onDismiss}>
            <X aria-hidden="true" />
          </Button>
        )}
      </div>

      <ul className="mt-3 grid gap-1.5 text-sm sm:pl-12" aria-label="Fontes">
        {batch.runs.map((run) => (
          <li key={run.id} className="flex min-w-0 items-center gap-2">
            <RunIcon run={run} />
            <span className="shrink-0 font-medium">{sourceName(run)}</span>
            <span className="truncate text-muted-foreground">{describeRun(run, now)}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}

function RunIcon({ run }: { run: IngestionRun }) {
  const className = 'size-3.5 shrink-0'
  if (isQueued(run)) {
    return <Circle className={cn(className, 'text-muted-foreground')} aria-label="Na fila" />
  }
  if (run.status === 'running') {
    return <Loader2 className={cn(className, 'animate-spin text-primary')} aria-label="Buscando" />
  }
  if (run.status === 'succeeded') {
    return <CheckCircle2 className={cn(className, 'text-primary')} aria-label="Concluída" />
  }
  if (run.status === 'failed') {
    return <CircleAlert className={cn(className, 'text-destructive')} aria-label="Falhou" />
  }
  return <Clock className={cn(className, 'text-muted-foreground')} aria-label="Pulada" />
}

function headline(totals: ReturnType<typeof batchTotals>) {
  if (totals.created > 0) {
    return (
      <>
        Pronto!{' '}
        <span className="rounded-full bg-highlight px-2 py-0.5 font-medium text-highlight-foreground text-sm">
          {totals.created} {totals.created === 1 ? 'vaga nova' : 'vagas novas'}
        </span>
      </>
    )
  }
  return totals.fetched > 0
    ? 'Pronto! Nenhuma vaga nova desta vez.'
    : 'Nenhuma fonte pôde ser consultada agora.'
}

function finishedSummary(totals: ReturnType<typeof batchTotals>): string {
  const parts = [
    `${totals.fetched} ${totals.fetched === 1 ? 'vaga analisada' : 'vagas analisadas'}`,
  ]
  if (totals.filtered > 0) parts.push(`${totals.filtered} fora dos critérios das suas buscas`)
  if (totals.failed > 0)
    parts.push(`${totals.failed} ${totals.failed === 1 ? 'fonte falhou' : 'fontes falharam'}`)
  return parts.join(' · ')
}

const sourceName = (run: IngestionRun) => SOURCE_LABELS[run.sourceKey] ?? run.sourceName

/** The error of the last "Buscar vagas" click, shown until the next one. */
function useStartError(): Error | null {
  const errors = useMutationState({
    filters: { mutationKey: searchKeys.start },
    select: (mutation) => mutation.state.error,
  })
  return errors.at(-1) ?? null
}

function StartError({ error }: { error: Error }) {
  const message =
    error instanceof ApiError && error.status === 409
      ? /already running/i.test(error.message)
        ? 'Já tem uma busca rodando. Espere ela terminar.'
        : 'Você ainda não tem buscas ativas.'
      : 'Não foi possível iniciar a busca agora. Tente de novo.'
  const needsSearch = error instanceof ApiError && /no enabled searches/i.test(error.message)

  return (
    <div
      role="alert"
      className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-dashed p-4 text-sm"
    >
      <CircleAlert className="size-4 shrink-0 text-destructive" aria-hidden="true" />
      <span>{message}</span>
      {needsSearch ? (
        <Link href="/searches" className="font-medium underline underline-offset-4">
          Criar uma busca
        </Link>
      ) : null}
    </div>
  )
}

/** Which finished batch the user closed (per browser; harmless if storage is unavailable). */
function useDismissedBatch(): [string | null, (id: string) => void] {
  const [dismissed, setDismissed] = useState<string | null>(null)
  useEffect(() => {
    try {
      setDismissed(localStorage.getItem(DISMISSED_KEY))
    } catch {
      // private mode / blocked storage: the panel just shows again after a reload
    }
  }, [])
  return [
    dismissed,
    (id) => {
      setDismissed(id)
      try {
        localStorage.setItem(DISMISSED_KEY, id)
      } catch {
        // ignore
      }
    },
  ]
}
