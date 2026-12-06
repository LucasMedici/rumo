'use client'

import type { Match, MatchOutcome } from '@rumo/contracts'
import { CircleCheck, CircleDashed, CircleHelp, CircleMinus, CircleX } from 'lucide-react'
import Link from 'next/link'
import { cn } from '@/lib/utils'
import {
  describeCriterion,
  MATCH_CRITERION_LABELS,
  MATCH_LEVEL_LABELS,
  MATCH_OUTCOME_LABELS,
} from '../match'

const ICONS: Record<MatchOutcome, { icon: typeof CircleCheck; className: string }> = {
  match: { icon: CircleCheck, className: 'text-primary' },
  partial: { icon: CircleMinus, className: 'text-foreground/70' },
  miss: { icon: CircleX, className: 'text-destructive' },
  unknown: { icon: CircleHelp, className: 'text-muted-foreground' },
  not_set: { icon: CircleDashed, className: 'text-muted-foreground' },
}

const SCORE_STYLES: Record<Match['level'], string> = {
  high: 'bg-highlight text-highlight-foreground',
  medium: 'border border-border',
  low: 'border border-dashed border-border text-muted-foreground',
}

/** "Compatibilidade": the Match Score with one line per criterion (why it got that score). */
export function MatchBreakdown({ jobId, match }: { jobId: string; match: Match | null }) {
  const headingId = `job-match-${jobId}`

  if (!match) {
    return (
      <section aria-labelledby={headingId} className="rounded-xl border border-dashed p-4 text-sm">
        <h2 id={headingId} className="font-medium">
          Compatibilidade
        </h2>
        <p className="mt-1 text-muted-foreground">
          Preencha o{' '}
          <Link href="/profile" className="text-foreground underline underline-offset-4">
            Perfil
          </Link>{' '}
          (tecnologias, senioridade, onde quer trabalhar) para ver o quanto cada vaga combina com
          você.
        </p>
      </section>
    )
  }

  const hasMissingProfile = match.criteria.some((entry) => entry.outcome === 'not_set')

  return (
    <section aria-labelledby={headingId} className="grid gap-3 rounded-xl border bg-card p-4">
      <div className="flex items-center gap-3">
        <span
          className={cn(
            'inline-flex size-12 shrink-0 items-center justify-center rounded-full font-semibold tabular-nums',
            SCORE_STYLES[match.level],
          )}
        >
          {match.score}
        </span>
        <div>
          <h2 id={headingId} className="font-medium">
            Compatibilidade {MATCH_LEVEL_LABELS[match.level].toLowerCase()}
          </h2>
          <p className="text-muted-foreground text-sm">
            {match.score} de 100 pontos comparando a vaga com o seu perfil.
          </p>
        </div>
      </div>

      <ul className="grid gap-2.5">
        {match.criteria.map((entry) => {
          const { icon: Icon, className } = ICONS[entry.outcome]
          return (
            <li key={entry.criterion} className="flex items-start gap-2.5 text-sm">
              <Icon className={cn('mt-0.5 size-4 shrink-0', className)} aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <p className="font-medium">
                  {MATCH_CRITERION_LABELS[entry.criterion]}
                  <span className="sr-only">: {MATCH_OUTCOME_LABELS[entry.outcome]}</span>
                </p>
                <p className="text-muted-foreground text-pretty">{describeCriterion(entry)}</p>
              </div>
              <span className="shrink-0 text-muted-foreground text-xs tabular-nums">
                {entry.outcome === 'not_set' ? '—' : `${entry.points}/${entry.maxPoints}`}
              </span>
            </li>
          )
        })}
      </ul>

      {hasMissingProfile ? (
        <p className="text-muted-foreground text-xs">
          O que não está no{' '}
          <Link href="/profile" className="underline underline-offset-4 hover:text-foreground">
            Perfil
          </Link>{' '}
          fica de fora da conta, e os outros critérios dividem os pontos.
        </p>
      ) : null}
    </section>
  )
}
