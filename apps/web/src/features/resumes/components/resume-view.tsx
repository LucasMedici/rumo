'use client'

import type { Resume } from '@rumo/contracts'
import { ArrowLeft, Download, Pencil, RefreshCw, ShieldCheck, Sparkles, Undo2 } from 'lucide-react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { useSyncExternalStore } from 'react'
import { ConfirmDelete } from '@/components/confirm-delete'
import { FormMessage } from '@/components/form/form-message'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import {
  useDeleteResume,
  useDownloadResume,
  useGenerateResume,
  useJobGeneration,
  useRestoreResume,
  useResume,
  useUpdateResume,
} from '../api'
import {
  CHECK_LIMITS,
  CORRECTION_SECTION_LABELS,
  correctionReason,
  formatCost,
  formatTokens,
  RESUME_LANGUAGE_LABELS,
  resumeErrorMessage,
} from '../format'
import { resumeDrafts } from '../resume-drafts'
import { FinalizeDialog } from './finalize-dialog'
import { ResumeDocument } from './resume-document'
import { ResumeEditor } from './resume-editor'
import { ResumeStatus } from './resume-status'

const dateTime = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' })

/** Resume page (/resumes/[id]): the document, what the AI emphasized and what Rumo corrected. */
export function ResumeView() {
  const { id } = useParams<{ id: string }>()
  const { data: resume, isPending, error } = useResume(id)
  const draft = useSyncExternalStore(
    resumeDrafts.subscribe,
    () => resumeDrafts.get(id),
    () => undefined,
  )
  const update = useUpdateResume(id)
  const edit = () => {
    if (!resume) return
    update.reset()
    resumeDrafts.start(id, resume.content)
    window.scrollTo({ top: 0 })
  }

  if (isPending) {
    return (
      <div className="grid gap-6">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-[32rem] w-full" />
      </div>
    )
  }

  if (!resume) {
    return (
      <div className="rounded-xl border border-dashed p-10 text-center">
        <h1 className="font-medium">Currículo não encontrado</h1>
        <p className="mt-1 text-muted-foreground text-sm">{resumeErrorMessage(error)}</p>
        <Button
          variant="outline"
          className="mt-4"
          render={<Link href="/resumes" />}
          nativeButton={false}
        >
          Ver todos os currículos
        </Button>
      </div>
    )
  }

  return (
    <div className="grid gap-6">
      <div>
        <Link
          href="/resumes"
          className="inline-flex items-center gap-1 text-muted-foreground text-sm hover:text-foreground"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Currículos
        </Link>
      </div>

      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-balance font-semibold text-2xl tracking-tight">
            Currículo para {resume.jobTitle}
          </h1>
          <p className="mt-1 text-muted-foreground">
            <span className="mr-2 inline-flex align-text-bottom">
              <ResumeStatus resume={resume} />
            </span>
            {resume.jobId ? (
              <Link
                href={`/jobs/${resume.jobId}`}
                className="underline underline-offset-4 hover:text-foreground"
              >
                {resume.companyName}
              </Link>
            ) : (
              resume.companyName
            )}
            {' · '}
            {RESUME_LANGUAGE_LABELS[resume.language]}
            {' · '}
            {dateTime.format(new Date(resume.createdAt))}
            {resume.edited ? ' · Editado por você' : null}
          </p>
        </div>
        {draft ? null : <ResumeActions resume={resume} onEdit={edit} />}
      </header>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        {draft ? (
          <ResumeEditor
            draft={draft}
            language={resume.language}
            changed={resumeDrafts.changed(id)}
            finalized={resume.finalizedAt !== null}
            pending={update.isPending}
            error={update.error ? resumeErrorMessage(update.error) : undefined}
            onChange={(change) => resumeDrafts.update(id, change)}
            onSave={(input) =>
              update.mutate(input, {
                onSuccess: () => {
                  resumeDrafts.finish(id)
                  window.scrollTo({ top: 0 })
                },
              })
            }
            onCancel={() => resumeDrafts.finish(id)}
          />
        ) : (
          <ResumeDocument content={resume.content} language={resume.language} />
        )}
        <aside className="grid gap-4 lg:sticky lg:top-4">
          <Notes notes={resume.notes} />
          <Corrections resume={resume} />
          <CostCard resume={resume} />
        </aside>
      </div>
    </div>
  )
}

function ResumeActions({ resume, onEdit }: { resume: Resume; onEdit: () => void }) {
  const router = useRouter()
  const generate = useGenerateResume()
  // Also busy when the generation was started on the job's own page.
  const { pending: generating } = useJobGeneration(resume.jobId)
  const remove = useDeleteResume()
  const restore = useRestoreResume()
  const download = useDownloadResume()
  const finalized = resume.finalizedAt !== null
  const error = generate.error ?? download.error

  return (
    <div className="grid gap-2 sm:justify-items-end">
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" onClick={onEdit}>
          <Pencil aria-hidden="true" />
          Editar
        </Button>
        {finalized ? null : <FinalizeDialog resume={resume} onEdit={onEdit} />}
        <Button
          variant={finalized ? 'default' : 'outline'}
          disabled={!finalized || download.isPending}
          aria-describedby={finalized ? undefined : 'pdf-hint'}
          onClick={() => download.mutate(resume)}
        >
          <Download aria-hidden="true" />
          {download.isPending ? 'Baixando…' : 'Baixar PDF'}
        </Button>
      </div>
      {finalized ? null : (
        <p id="pdf-hint" className="text-muted-foreground text-xs">
          Finalize o currículo para baixar o PDF.
        </p>
      )}
      <div className="flex flex-wrap gap-2 sm:justify-end">
        {resume.edited ? (
          <ConfirmDelete
            icon={<Undo2 aria-hidden="true" />}
            label="Voltar ao original"
            title="Voltar ao texto original?"
            description="O currículo volta a ser como a IA gerou, sem custo. Tudo o que você editou nele se perde."
            confirmLabel="Voltar ao original"
            pendingLabel="Voltando…"
            pending={restore.isPending}
            error={restore.error ? resumeErrorMessage(restore.error) : undefined}
            onConfirm={async () => {
              try {
                await restore.mutateAsync(resume.id)
              } catch {
                return false // shown in the dialog from restore.error
              }
              return true
            }}
          />
        ) : null}
        {resume.jobId ? (
          <Button
            variant="ghost"
            disabled={generating}
            onClick={() =>
              generate.mutate(
                { jobId: resume.jobId ?? '', language: resume.language },
                { onSuccess: (created) => router.push(`/resumes/${created.id}`) },
              )
            }
          >
            <RefreshCw className={generating ? 'animate-spin' : undefined} aria-hidden="true" />
            {generating ? 'Gerando…' : 'Gerar outra versão'}
          </Button>
        ) : null}
        <ConfirmDelete
          label="Apagar"
          title="Apagar este currículo?"
          description="Só esta versão é apagada, e não dá para recuperar. Gerar outra cobra de novo na sua conta da OpenAI."
          confirmLabel="Apagar"
          pendingLabel="Apagando…"
          pending={remove.isPending}
          error={remove.error ? resumeErrorMessage(remove.error) : undefined}
          onConfirm={async () => {
            try {
              await remove.mutateAsync(resume.id)
            } catch {
              return false // shown in the dialog from remove.error
            }
            router.push('/resumes')
            return true
          }}
        />
      </div>
      {error ? <FormMessage error={resumeErrorMessage(error)} /> : null}
    </div>
  )
}

function Notes({ notes }: { notes: string[] }) {
  if (notes.length === 0) return null
  return (
    <Card size="sm">
      <CardContent className="grid gap-2">
        <h2 className="flex items-center gap-2 font-medium text-sm">
          <Sparkles className="size-4 text-primary" aria-hidden="true" />O que a IA destacou
        </h2>
        <ul className="grid list-disc gap-1.5 pl-5 text-muted-foreground text-sm marker:text-muted-foreground">
          {notes.map((note) => (
            <li key={note} className="text-pretty">
              {note}
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  )
}

function Corrections({ resume }: { resume: Resume }) {
  const { corrections } = resume
  return (
    <Card size="sm">
      <CardContent className="grid gap-2">
        <h2 className="flex items-center gap-2 font-medium text-sm">
          <ShieldCheck className="size-4 text-primary" aria-hidden="true" />
          Checagem contra invenções
        </h2>
        {corrections.length === 0 ? (
          <p className="text-pretty text-muted-foreground text-sm">
            Nada foi descartado no texto da IA.
          </p>
        ) : (
          <>
            <p className="text-pretty text-muted-foreground text-sm">
              {corrections.length === 1
                ? 'O Rumo descartou 1 trecho que o seu perfil não confirma:'
                : `O Rumo descartou ${corrections.length} trechos que o seu perfil não confirma:`}
            </p>
            <ul className="grid gap-3">
              {corrections.map((correction) => (
                <li
                  key={`${correction.section}-${correction.rejected}`}
                  className="grid gap-1 border-l-2 pl-3 text-sm"
                >
                  <span className="text-muted-foreground text-xs">
                    {CORRECTION_SECTION_LABELS[correction.section]}: {correctionReason(correction)}
                  </span>
                  <s className="text-pretty text-muted-foreground">{correction.rejected}</s>
                  <span className="text-pretty">
                    {correction.replacement
                      ? `No lugar: ${correction.replacement}`
                      : 'Ficou de fora.'}
                  </span>
                </li>
              ))}
            </ul>
          </>
        )}
        <p className="text-pretty text-muted-foreground text-xs">{CHECK_LIMITS}</p>
      </CardContent>
    </Card>
  )
}

function CostCard({ resume }: { resume: Resume }) {
  return (
    <Card size="sm">
      <CardContent className="grid gap-1 text-sm">
        <h2 className="font-medium">Custo</h2>
        {resume.costUsd !== null ? (
          <p className="font-semibold text-lg tabular-nums">{formatCost(resume.costUsd)}</p>
        ) : (
          <p className="text-pretty text-muted-foreground">
            Informe os preços do modelo nas{' '}
            <Link href="/settings" className="text-ring hover:underline">
              Configurações
            </Link>{' '}
            para ver o custo dos próximos currículos.
          </p>
        )}
        <p className="text-muted-foreground tabular-nums">
          {resume.model} · {formatTokens(resume.inputTokens)} tokens de entrada,{' '}
          {formatTokens(resume.outputTokens)} de saída
        </p>
      </CardContent>
    </Card>
  )
}
