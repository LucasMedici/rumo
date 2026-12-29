'use client'

import { ChevronRight, FileText } from 'lucide-react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { useResumes } from '../api'
import { formatCost, RESUME_LANGUAGE_LABELS } from '../format'
import { ResumeStatus } from './resume-status'

const dateTime = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' })

/** "Currículos" (/resumes): every generated resume, newest first. */
export function ResumeList() {
  const { data, isPending, isError, refetch } = useResumes()

  return (
    <div className="grid gap-6">
      <div>
        <h1 className="text-balance font-semibold text-2xl tracking-tight">Currículos</h1>
        <p className="text-pretty text-muted-foreground text-sm">
          Cada currículo é feito para uma vaga, a partir do seu Perfil. Para gerar um, abra a vaga
          em Descobrir ou Minhas vagas.
        </p>
      </div>

      {isPending ? (
        <div className="grid gap-3">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
        </div>
      ) : isError ? (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-dashed p-4">
          <p className="text-muted-foreground text-sm">Não foi possível carregar os currículos.</p>
          <Button variant="outline" size="sm" onClick={() => refetch()}>
            Tentar de novo
          </Button>
        </div>
      ) : data.items.length === 0 ? (
        <div className="rounded-xl border border-dashed p-10 text-center">
          <FileText className="mx-auto size-6 text-muted-foreground" aria-hidden="true" />
          <h2 className="mt-3 font-medium">Nenhum currículo ainda</h2>
          <p className="mt-1 text-pretty text-muted-foreground text-sm">
            Abra uma vaga e use "Gerar currículo".
          </p>
          <Button
            variant="outline"
            className="mt-4"
            render={<Link href="/discover" />}
            nativeButton={false}
          >
            Ir para Descobrir
          </Button>
        </div>
      ) : (
        <ul className="grid gap-3">
          {data.items.map((resume) => (
            <li key={resume.id}>
              <Card className="relative transition-colors hover:bg-muted/40">
                <CardContent className="flex items-center gap-3">
                  <div className="grid min-w-0 flex-1 gap-0.5">
                    <Link
                      href={`/resumes/${resume.id}`}
                      className="truncate font-medium after:absolute after:inset-0"
                    >
                      {resume.jobTitle}
                    </Link>
                    <p className="truncate text-muted-foreground text-sm">
                      {resume.companyName}
                      {' · '}
                      {RESUME_LANGUAGE_LABELS[resume.language]}
                      {' · '}
                      {dateTime.format(new Date(resume.createdAt))}
                      {resume.costUsd !== null ? ` · ${formatCost(resume.costUsd)}` : null}
                    </p>
                  </div>
                  <ResumeStatus resume={resume} />
                  <ChevronRight className="size-4 text-muted-foreground" aria-hidden="true" />
                </CardContent>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
