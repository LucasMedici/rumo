'use client'

import { Plus, Search as SearchIcon } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { useCreateSearch, useSearches } from '../api'
import { RunSearchesButton } from './run-searches-button'
import { SearchCard } from './search-card'
import { SearchForm } from './search-form'
import { SearchProgress } from './search-progress'

export function SearchesView() {
  const { data: searches, isPending, isError, refetch } = useSearches()
  const createSearch = useCreateSearch()
  const [creating, setCreating] = useState(false)

  return (
    // minmax(0, 1fr): grid items default to their content width, so long lines would overflow.
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-balance font-semibold text-2xl tracking-tight">Filtros de busca</h1>
          <p className="text-muted-foreground text-sm">
            O que o Rumo procura para você, e onde. O que elas encontram aparece em Descobrir.
          </p>
        </div>
        <div className="flex gap-2">
          <Button size="lg" variant="outline" onClick={() => setCreating(true)}>
            <Plus aria-hidden="true" />
            Nova busca
          </Button>
          {searches && searches.length > 0 ? <RunSearchesButton /> : null}
        </div>
      </div>

      <SearchProgress />

      {isPending ? (
        <div className="grid gap-3" role="status" aria-label="Carregando buscas">
          <Skeleton className="h-36 w-full" />
          <Skeleton className="h-36 w-full" />
        </div>
      ) : isError ? (
        <div className="rounded-xl border border-dashed p-8 text-center">
          <p className="text-muted-foreground text-sm">Não foi possível carregar suas buscas.</p>
          <Button variant="outline" size="sm" className="mt-3" onClick={() => refetch()}>
            Tentar de novo
          </Button>
        </div>
      ) : searches.length === 0 ? (
        <div className="flex flex-col items-center rounded-xl border border-dashed px-6 py-14 text-center">
          <div className="rounded-full bg-muted p-3">
            <SearchIcon className="size-5 text-muted-foreground" aria-hidden="true" />
          </div>
          <h2 className="mt-4 font-medium">Nenhuma busca ainda</h2>
          <p className="mt-1 max-w-sm text-muted-foreground text-sm">
            Diga o cargo que você procura e onde, e o Rumo junta as vagas de todas as fontes.
          </p>
          <Button className="mt-5" onClick={() => setCreating(true)}>
            <Plus aria-hidden="true" />
            Criar primeira busca
          </Button>
        </div>
      ) : (
        <ul className="grid grid-cols-[minmax(0,1fr)] gap-3">
          {searches.map((search) => (
            <li key={search.id} className="min-w-0">
              <SearchCard search={search} />
            </li>
          ))}
        </ul>
      )}

      <Dialog open={creating} onOpenChange={setCreating}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>Nova busca</DialogTitle>
            <DialogDescription>O que procurar e em quais fontes.</DialogDescription>
          </DialogHeader>
          <SearchForm
            submitLabel="Criar busca"
            onCancel={() => setCreating(false)}
            onSubmit={async (input) => {
              await createSearch.mutateAsync(input)
              setCreating(false)
            }}
          />
        </DialogContent>
      </Dialog>
    </div>
  )
}
