'use client'

import { Loader2, Radar } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useLatestBatch, useStartBatch } from '../api'

/** The main action of "Descobrir": runs every enabled search (progress in <SearchProgress />). */
export function RunSearchesButton() {
  const { data: batch } = useLatestBatch()
  const start = useStartBatch()
  const running = batch?.status === 'running' || start.isPending

  return (
    <Button size="lg" className="px-4" onClick={() => start.mutate({})} disabled={running}>
      {running ? (
        <Loader2 className="animate-spin" aria-hidden="true" />
      ) : (
        <Radar aria-hidden="true" />
      )}
      {running ? 'Buscando…' : 'Buscar vagas'}
    </Button>
  )
}
