'use client'

import type { CleanupResult, StorageSummary } from '@rumo/contracts'
import { Eraser } from 'lucide-react'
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
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { ApiError } from '@/lib/api-client'
import { useHydrated } from '@/lib/use-hydrated'
import { useCleanup, useCleanupPreview, useStorage } from '../api'
import {
  formatApproxCount,
  formatBytes,
  formatPercent,
  TABLE_LABELS,
  usagePercent,
} from '../format'
import { UsageBar } from './usage-bar'

export function StorageView() {
  const { data, isPending, isError, refetch } = useStorage()
  // The sidebar meter loads the same data and may have it before this page hydrates.
  const hydrated = useHydrated()

  return (
    <div className="grid gap-6">
      <div>
        <h1 className="text-balance font-semibold text-2xl tracking-tight">Armazenamento</h1>
        <p className="text-muted-foreground text-sm">
          Quanto do banco gratuito o Rumo está usando, e o que é apagado sozinho.
        </p>
      </div>

      {isPending || !hydrated ? (
        <StorageSkeleton />
      ) : isError ? (
        <div className="rounded-xl border border-dashed p-8 text-center">
          <p className="text-muted-foreground text-sm">Não foi possível carregar o uso do banco.</p>
          <Button variant="outline" size="sm" className="mt-3" onClick={() => refetch()}>
            Tentar de novo
          </Button>
        </div>
      ) : (
        <>
          <UsageCard data={data} />
          <JobsCard data={data} />
          <RetentionCard data={data} />
          <TablesCard data={data} />
        </>
      )}
    </div>
  )
}

function UsageCard({ data }: { data: StorageSummary }) {
  const { usedBytes, limitBytes, appBytes } = data.database
  const percent = usagePercent(usedBytes, limitBytes)

  return (
    <Card>
      <CardHeader>
        <CardTitle>Uso do banco</CardTitle>
        <CardDescription>Plano gratuito do Supabase: {formatBytes(limitBytes)}.</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4">
        <div className="flex items-baseline justify-between gap-4">
          <p className="font-semibold text-3xl tabular-nums tracking-tight">
            {formatBytes(usedBytes)}
            <span className="ml-2 font-normal text-base text-muted-foreground">
              de {formatBytes(limitBytes)}
            </span>
          </p>
          <p className="text-muted-foreground text-sm tabular-nums">{formatPercent(percent)}</p>
        </div>
        <UsageBar percent={percent} level={data.level} label="Uso do banco" className="h-2.5" />
        {data.level !== 'ok' ? (
          <p
            className={
              data.level === 'critical' ? 'text-destructive text-sm' : 'text-sm text-warning'
            }
          >
            {data.level === 'critical'
              ? 'O banco está quase cheio. Libere espaço ou reduza as buscas antes de buscar de novo.'
              : 'O banco passou de 70%. Vale liberar espaço ou revisar as buscas.'}
          </p>
        ) : null}
        <dl className="grid gap-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-muted-foreground text-xs">Tabelas do Rumo</dt>
            <dd className="mt-1 tabular-nums">
              {formatBytes(appBytes)}
              <span className="text-muted-foreground">
                {' '}
                · o resto é do próprio Supabase (login, configurações)
              </span>
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground text-xs">Ainda cabem</dt>
            <dd className="mt-1">
              {formatApproxCount(data.estimate.remainingJobs)} vagas
              <span className="text-muted-foreground">
                {' '}
                · estimativa, ~{formatBytes(data.estimate.bytesPerJob)} por vaga
              </span>
            </dd>
          </div>
        </dl>
      </CardContent>
    </Card>
  )
}

function JobsCard({ data }: { data: StorageSummary }) {
  const { total, kept, bySource } = data.jobs
  return (
    <Card>
      <CardHeader>
        <CardTitle>Vagas guardadas</CardTitle>
        <CardDescription>
          {total.toLocaleString('pt-BR')} vagas no banco ·{' '}
          {kept === 1 ? '1 está' : `${kept.toLocaleString('pt-BR')} estão`} em Minhas vagas e nunca{' '}
          {kept === 1 ? 'é apagada sozinha' : 'são apagadas sozinhas'}.
        </CardDescription>
      </CardHeader>
      {bySource.length > 0 ? (
        <CardContent>
          <ul className="grid gap-2 text-sm">
            {bySource.map((source) => (
              <li key={source.key} className="flex items-center justify-between gap-4">
                <span>{source.key === 'manual' ? 'Importadas por você' : source.name}</span>
                <span className="text-muted-foreground tabular-nums">
                  {source.count.toLocaleString('pt-BR')}
                </span>
              </li>
            ))}
          </ul>
        </CardContent>
      ) : null}
    </Card>
  )
}

function RetentionCard({ data }: { data: StorageSummary }) {
  const { maxPostingAgeDays, unseenDays, maxAgeDays } = data.retention
  return (
    <Card>
      <CardHeader>
        <CardTitle>Limpeza automática</CardTitle>
        <CardDescription>Roda antes de cada busca, que é quando o banco cresce.</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4">
        <ul className="grid list-disc gap-2 pl-5 text-sm marker:text-muted-foreground">
          <li>Vagas publicadas há mais de {maxPostingAgeDays} dias nem são salvas.</li>
          <li>
            Vagas fora de Minhas vagas são apagadas depois de {unseenDays} dias sem aparecer nas
            fontes (encerradas) ou {maxAgeDays} dias depois de encontradas.
          </li>
          <li>Salvou a vaga? Ela fica para sempre, junto com todo o conteúdo dela.</li>
        </ul>
        <CleanupButton />
      </CardContent>
    </Card>
  )
}

function CleanupButton() {
  const [open, setOpen] = useState(false)
  const [result, setResult] = useState<CleanupResult | null>(null)
  const preview = useCleanupPreview(open)
  const cleanup = useCleanup()
  const nothingToClean = preview.data?.jobs === 0 && preview.data?.rawPostings === 0

  async function handleConfirm() {
    setResult(await cleanup.mutateAsync())
    setOpen(false)
  }

  return (
    <div className="grid gap-3">
      <AlertDialog open={open} onOpenChange={setOpen}>
        <AlertDialogTrigger render={<Button variant="outline" className="justify-self-start" />}>
          <Eraser aria-hidden="true" />
          Liberar espaço agora
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Liberar espaço agora?</AlertDialogTitle>
            <AlertDialogDescription>
              {preview.isPending
                ? 'Calculando o que pode ser apagado…'
                : preview.isError
                  ? 'Não foi possível calcular agora. Tente de novo.'
                  : nothingToClean
                    ? 'Nada para limpar: nenhuma vaga ou conteúdo passou dos prazos.'
                    : `Serão apagadas ${preview.data.jobs.toLocaleString('pt-BR')} vagas que não estão em Minhas vagas e o conteúdo original de ${preview.data.rawPostings.toLocaleString('pt-BR')} vagas que as fontes não mostram mais. Isso não pode ser desfeito.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {cleanup.isError ? (
            <p className="text-destructive text-sm">
              {cleanup.error instanceof ApiError && cleanup.error.status === 409
                ? 'Uma busca está rodando. Espere ela terminar.'
                : 'Não foi possível liberar espaço agora. Tente de novo.'}
            </p>
          ) : null}
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={handleConfirm}
              disabled={!preview.data || nothingToClean || cleanup.isPending}
            >
              {cleanup.isPending ? 'Liberando…' : 'Apagar e liberar'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {result ? (
        <output className="text-muted-foreground text-sm">
          Pronto: {result.jobs.toLocaleString('pt-BR')} vagas apagadas · banco de{' '}
          {formatBytes(result.usedBytesBefore)} para {formatBytes(result.usedBytesAfter)}.
        </output>
      ) : null}
    </div>
  )
}

function TablesCard({ data }: { data: StorageSummary }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Detalhes por tabela</CardTitle>
        <CardDescription>Inclui os índices de cada tabela.</CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="grid gap-2 text-sm">
          {data.tables.map((table) => (
            <li key={table.name} className="flex items-center justify-between gap-4">
              <span>
                {TABLE_LABELS[table.name] ?? table.name}
                <span className="ml-2 font-mono text-muted-foreground text-xs">{table.name}</span>
              </span>
              <span className="text-muted-foreground tabular-nums">{formatBytes(table.bytes)}</span>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  )
}

function StorageSkeleton() {
  return (
    <section className="grid gap-6" aria-busy="true" aria-label="Carregando uso do banco">
      {[0, 1, 2].map((item) => (
        <div key={item} className="rounded-xl border p-6">
          <Skeleton className="h-5 w-1/3" />
          <Skeleton className="mt-4 h-8 w-1/2" />
          <Skeleton className="mt-4 h-2 w-full" />
        </div>
      ))}
    </section>
  )
}
