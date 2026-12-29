'use client'

import { detectLanguage, type JobDetail, resumeLanguages } from '@rumo/contracts'
import { ChevronRight, FileText } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { FormMessage } from '@/components/form/form-message'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { cn } from '@/lib/utils'
import { useGenerateResume, useJobGeneration, useResumes } from '../api'
import {
  formatCost,
  RESUME_LANGUAGE_LABELS,
  resumeErrorAction,
  resumeErrorMessage,
} from '../format'
import { belongsToJob, type LanguageChoice, languageFor } from '../job-resume-state'
import { ResumeStatus } from './resume-status'

const dateTime = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' })

/**
 * "Currículo para esta vaga" in the job detail: generates a version in the job's language
 * (detected from the description, switchable) and lists the versions already made.
 */
export function JobResumeSection({ job }: { job: JobDetail }) {
  const router = useRouter()
  const detected = detectLanguage(job.description)
  // In "Descobrir" this section stays mounted while the panel switches jobs: what it remembers is
  // tied to the job it was done for (see job-resume-state.ts).
  const [choice, setChoice] = useState<LanguageChoice>(null)
  const language = languageFor(choice, job.id, detected)
  const generate = useGenerateResume()
  const { pending, error } = useJobGeneration(job.id)
  // The job on screen when a generation finishes (it may have changed meanwhile).
  const viewing = useRef(job.id)
  useEffect(() => {
    viewing.current = job.id
  }, [job.id])
  const { data } = useResumes(job.id)
  const versions = data?.items ?? []
  const action = error ? resumeErrorAction(error) : null

  return (
    <section aria-labelledby={`job-resume-${job.id}`}>
      <Card>
        <CardContent className="grid gap-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <FileText className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
              <div className="grid gap-0.5">
                <h2 id={`job-resume-${job.id}`} className="font-medium">
                  Currículo para esta vaga
                </h2>
                <p className="text-pretty text-muted-foreground text-sm">
                  A IA escolhe e reescreve o que está no seu Perfil, e o Rumo confere números,
                  tecnologias e senioridade. Leia antes de enviar. A vaga parece estar em{' '}
                  {RESUME_LANGUAGE_LABELS[detected].toLowerCase()}.
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <fieldset className="flex items-center gap-2">
              <legend className="sr-only">Idioma do currículo</legend>
              <span className="text-muted-foreground text-sm" aria-hidden="true">
                Idioma:
              </span>
              <div className="inline-flex rounded-lg border p-0.5">
                {resumeLanguages.map((option) => (
                  <label
                    key={option}
                    className={cn(
                      'cursor-pointer rounded-md px-2.5 py-1 text-sm transition-colors has-focus-visible:ring-3 has-focus-visible:ring-ring/50',
                      language === option
                        ? 'bg-accent text-accent-foreground'
                        : 'text-muted-foreground hover:text-foreground',
                    )}
                  >
                    <input
                      type="radio"
                      name={`resume-language-${job.id}`}
                      value={option}
                      checked={language === option}
                      onChange={() => setChoice({ jobId: job.id, language: option })}
                      className="sr-only"
                    />
                    {RESUME_LANGUAGE_LABELS[option]}
                  </label>
                ))}
              </div>
            </fieldset>
            <Button
              disabled={pending}
              onClick={() =>
                generate.mutate(
                  { jobId: job.id, language },
                  {
                    // Compares the request: the resume comes without a job if it was deleted meanwhile.
                    onSuccess: (resume, request) => {
                      if (belongsToJob(request, viewing.current))
                        router.push(`/resumes/${resume.id}`)
                    },
                  },
                )
              }
            >
              {pending
                ? 'Gerando… pode levar até 1 minuto'
                : versions.length > 0
                  ? 'Gerar nova versão'
                  : 'Gerar currículo'}
            </Button>
          </div>

          {error ? (
            <div className="grid gap-2">
              <FormMessage error={resumeErrorMessage(error)} />
              {action ? (
                <Link href={action.href} className="text-ring text-sm hover:underline">
                  {action.label}
                </Link>
              ) : null}
            </div>
          ) : null}

          {versions.length > 0 ? (
            <ul className="grid gap-1 border-t pt-3">
              {versions.map((version, index) => (
                <li key={version.id}>
                  <Link
                    href={`/resumes/${version.id}`}
                    className="flex items-center justify-between gap-3 rounded-md px-2 py-1.5 text-sm hover:bg-muted/60"
                  >
                    <span>
                      Versão {versions.length - index}
                      <span className="text-muted-foreground">
                        {' · '}
                        {RESUME_LANGUAGE_LABELS[version.language]}
                        {' · '}
                        {dateTime.format(new Date(version.createdAt))}
                        {version.costUsd !== null ? ` · ${formatCost(version.costUsd)}` : null}
                      </span>
                    </span>
                    <span className="flex shrink-0 items-center gap-2">
                      <ResumeStatus resume={version} />
                      <ChevronRight className="size-4 text-muted-foreground" aria-hidden="true" />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : null}
        </CardContent>
      </Card>
    </section>
  )
}
