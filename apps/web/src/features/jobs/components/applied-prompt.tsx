'use client'

import type { JobDetail } from '@rumo/contracts'
import { Check, CircleCheck } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { useUpdateTracking } from '../api'

/**
 * "Você se candidatou?": after "Candidatar-se" opens the job's site in a new tab, asks when the
 * user comes back to Rumo. Not asked when the job is already past "Salva".
 */
export function useAppliedPrompt(job: JobDetail) {
  const [askingFor, setAskingFor] = useState<string | null>(null)
  const listener = useRef<(() => void) | null>(null)

  const stopListening = () => {
    if (listener.current) window.removeEventListener('focus', listener.current)
    listener.current = null
  }
  // Leaving the job (or the page) cancels a pending question.
  useEffect(
    () => () => {
      if (listener.current) window.removeEventListener('focus', listener.current)
    },
    [],
  )

  const alreadyApplied = Boolean(job.tracking && job.tracking.status !== 'saved')

  return {
    asking: askingFor === job.id,
    /** Call when "Candidatar-se" is clicked: asks on the next return to this tab. */
    start() {
      if (alreadyApplied) return
      stopListening()
      const jobId = job.id
      const onFocus = () => {
        setAskingFor(jobId)
        stopListening()
      }
      listener.current = onFocus
      // The new tab takes the focus first; listen only after that, so we catch the return.
      window.setTimeout(() => {
        if (listener.current === onFocus) window.addEventListener('focus', onFocus)
      }, 500)
    },
    dismiss: () => setAskingFor(null),
  }
}

export function AppliedPrompt({ job, onDone }: { job: JobDetail; onDone: () => void }) {
  const update = useUpdateTracking(job.id)
  const status = job.tracking?.status ?? 'saved'
  const answeredYes = update.variables?.status === 'applied'

  // The job itself says it was saved: true as soon as the answer reaches the screen.
  if (answeredYes && status === 'applied') {
    return (
      <output className="fade-in flex animate-in items-center gap-2 rounded-xl border bg-card px-4 py-3 text-sm">
        <Check className="size-4 text-primary" aria-hidden="true" />
        Marcada como “Candidatei”. Ela está em Minhas vagas, com a data de hoje.
      </output>
    )
  }

  // The status was changed somewhere else: nothing left to ask.
  if (status !== 'saved') return null

  return (
    <div
      role="dialog"
      aria-label="Você se candidatou?"
      className="fade-in slide-in-from-top-1 flex animate-in flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-primary/40 bg-card px-4 py-3"
    >
      <p className="text-sm">
        <span className="font-medium">Você se candidatou a esta vaga?</span>{' '}
        <span className="text-muted-foreground">O Rumo guarda a data e acompanha o processo.</span>
      </p>
      <div className="flex gap-2">
        <Button
          size="sm"
          disabled={update.isPending}
          onClick={() => update.mutate({ status: 'applied' })}
        >
          <CircleCheck aria-hidden="true" />
          {update.isPending ? 'Salvando…' : 'Sim, candidatei'}
        </Button>
        <Button size="sm" variant="ghost" onClick={onDone} disabled={update.isPending}>
          Ainda não
        </Button>
      </div>
      {update.isError ? (
        <p className="w-full text-destructive text-sm">
          Não foi possível salvar agora. Tente de novo.
        </p>
      ) : null}
    </div>
  )
}
