'use client'

import type { Search } from '@rumo/contracts'
import { Loader2, Pencil, Play, Trash2 } from 'lucide-react'
import { useState } from 'react'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Switch } from '@/components/ui/switch'
import { useDeleteSearch, useLatestBatch, useStartBatch, useUpdateSearch } from '../api'
import { describeCriteria, formatWhen, SOURCE_LABELS, shortList } from '../format'
import { SearchForm } from './search-form'

export function SearchCard({ search }: { search: Search }) {
  const { data: batch } = useLatestBatch()
  const start = useStartBatch()
  const updateSearch = useUpdateSearch(search.id)
  const [editing, setEditing] = useState(false)

  const anyRunning = batch?.status === 'running' || start.isPending
  const thisRunning = anyRunning && (start.isPending || batch?.searchIds.includes(search.id))
  const { excludeTerms } = search.criteria

  return (
    <article className="min-w-0 rounded-xl border bg-card p-4">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 className="font-medium">{search.name}</h2>
          <p className="mt-1 text-muted-foreground text-sm">{describeCriteria(search.criteria)}</p>
          {excludeTerms.length > 0 ? (
            <p className="mt-0.5 truncate text-muted-foreground text-xs">
              Sem: {shortList(excludeTerms, 8)}
            </p>
          ) : null}
        </div>
        <div className="flex shrink-0 items-center gap-2 text-muted-foreground text-sm">
          {search.enabled ? 'Ativa' : 'Pausada'}
          <Switch
            checked={search.enabled}
            disabled={updateSearch.isPending}
            onCheckedChange={(enabled) => updateSearch.mutate({ enabled })}
            aria-label={search.enabled ? 'Pausar busca' : 'Reativar busca'}
          />
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        {search.sources.map((source) => (
          <Badge key={source.key} variant="secondary">
            {SOURCE_LABELS[source.key] ?? source.key}
            {source.key === 'company-boards'
              ? source.options.mode === 'all'
                ? ' · todas'
                : ` · ${source.options.boards.length}`
              : null}
          </Badge>
        ))}
        <span className="text-muted-foreground text-xs">
          {search.jobCount} {search.jobCount === 1 ? 'vaga encontrada' : 'vagas encontradas'}
          {search.lastRunAt
            ? ` · última busca ${formatWhen(search.lastRunAt)}`
            : ' · nunca executada'}
        </span>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Button
          size="sm"
          variant="outline"
          onClick={() => start.mutate({ searchIds: [search.id] })}
          disabled={anyRunning || !search.enabled}
        >
          {thisRunning ? (
            <Loader2 className="animate-spin" aria-hidden="true" />
          ) : (
            <Play aria-hidden="true" />
          )}
          {thisRunning ? 'Buscando…' : 'Buscar só esta'}
        </Button>
        {!search.enabled ? (
          <span className="text-muted-foreground text-xs">Reative a busca para executar.</span>
        ) : null}

        <div className="ml-auto flex gap-1">
          <Button variant="ghost" size="sm" onClick={() => setEditing(true)}>
            <Pencil aria-hidden="true" />
            Editar
          </Button>
          <DeleteSearchButton search={search} />
        </div>
      </div>

      <Dialog open={editing} onOpenChange={setEditing}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>Editar busca</DialogTitle>
            <DialogDescription>{search.name}</DialogDescription>
          </DialogHeader>
          <SearchForm
            search={search}
            submitLabel="Salvar alterações"
            onCancel={() => setEditing(false)}
            onSubmit={async (input) => {
              await updateSearch.mutateAsync(input)
              setEditing(false)
            }}
          />
        </DialogContent>
      </Dialog>
    </article>
  )
}

function DeleteSearchButton({ search }: { search: Search }) {
  const deleteSearch = useDeleteSearch(search.id)

  return (
    <AlertDialog>
      <AlertDialogTrigger render={<Button variant="ghost" size="sm" />}>
        <Trash2 aria-hidden="true" />
        Excluir
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Excluir a busca “{search.name}”?</AlertDialogTitle>
          <AlertDialogDescription>
            As vagas que só ela encontrou saem de Descobrir. As que você salvou continuam em Minhas
            vagas.
          </AlertDialogDescription>
        </AlertDialogHeader>
        {deleteSearch.isError ? (
          <p className="text-destructive text-sm">Não foi possível excluir agora. Tente de novo.</p>
        ) : null}
        <AlertDialogFooter>
          <AlertDialogCancel>Cancelar</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            onClick={() => deleteSearch.mutate()}
            disabled={deleteSearch.isPending}
          >
            {deleteSearch.isPending ? 'Excluindo…' : 'Excluir'}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
