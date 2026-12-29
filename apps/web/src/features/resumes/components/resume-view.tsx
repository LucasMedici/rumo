'use client'

import type { Resume } from '@rumo/contracts'
import { ArrowLeft, RefreshCw, ShieldCheck, Sparkles } from 'lucide-react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { ConfirmDelete } from '@/components/confirm-delete'
import { FormMessage } from '@/components/form/form-message'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { useDeleteResume, useGenerateResume, useJobGeneration, useResume } from '../api'
import {
  CHECK_LIMITS,
  CORRECTION_SECTION_LABELS,
  correctionReason,
  formatCost,
  formatTokens,
  RESUME_LANGUAGE_LABELS,
  resumeErrorMessage,
} from '../format'
import { ResumeDocument } from './resume-document'

const dateTime = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' })

/** Resume page (/resumes/[id]): the document, what the AI emphasized and what Rumo corrected. */
export function ResumeView() {
  const { id } = useParams<{ id: string }>()
  const { data: resume, isPending, error } = useResume(id)

  if (isPending) {
    return (
      <div className="grid gap-6">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-[32rem] w-full" />
      </div>
    )
  }

  if (error) {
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
          </p>
        </div>
        <ResumeActions resume={resume} />
      </header>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <ResumeDocument content={resume.content} language={resume.language} />
        <aside className="grid gap-4 lg:sticky lg:top-4">
          <Notes notes={resume.notes} />
          <Corrections resume={resume} />
          <CostCard resume={resume} />
        </aside>
      </div>
    </div>
  )
}

function ResumeActions({ resume }: { resume: Resume }) {
  const router = useRouter()
  const generate = useGenerateResume()
  // Also busy when the generation was started on the job's own page.
  const { pending: generating } = useJobGeneration(resume.jobId)
  const remove = useDeleteResume()
  const { error } = generate

  return (
    <div className="grid justify-items-end gap-2">
      <div className="flex flex-wrap gap-2">
        {resume.jobId ? (
          <Button
            variant="outline"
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
