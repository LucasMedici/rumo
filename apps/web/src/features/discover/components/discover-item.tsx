'use client'

import type { JobSummary } from '@rumo/contracts'
import { Bookmark, BookmarkCheck, EyeOff, MapPin, RotateCcw, Wallet } from 'lucide-react'
import Link from 'next/link'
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
import { useDismissJob, useRemoveJob, useRestoreJob, useSaveJob } from '@/features/jobs/api'
import { MatchBadge } from '@/features/jobs/components/match-badge'
import { QualityBadges } from '@/features/jobs/components/quality-badges'
import { SkillChips } from '@/features/jobs/components/skill-chips'
import {
  formatLocation,
  formatSalary,
  isNewDiscovery,
  jobDateLabel,
  SENIORITY_LABELS,
  sourceLabel,
} from '@/features/jobs/format'
import { APPLICATION_STATUS_LABELS } from '@/features/jobs/tracking'
import { useProfile } from '@/features/profile/api'
import { skillLevels } from '@/features/profile/match'
import { cn } from '@/lib/utils'

type Props = {
  job: JobSummary
  selected: boolean
  /** When the latest "Buscar vagas" started: jobs found since then are "Nova". */
  newSince: string | null
  /** Link that selects this job, keeping the current filters. */
  href: string
  /** After "Descartar" (offer "Desfazer", move the selection). */
  onDismissed: (job: JobSummary) => void
}

/**
 * Compact, selectable job card. The whole card is a link (stretched over the card), and the
 * quick actions (save, dismiss) sit above it — never nested inside the link (invalid HTML,
 * confusing for screen readers).
 */
export function DiscoverItem({ job, selected, newSince, href, onDismissed }: Props) {
  const location = formatLocation(job)
  const isNew = isNewDiscovery(job, newSince)
  const levels = skillLevels(useProfile().data?.skills)
  const sources = job.sources.filter((source) => source.key !== 'manual')

  return (
    <div
      className={cn(
        'relative rounded-xl border bg-card p-4 transition-colors hover:border-foreground/20',
        selected && 'border-primary/60 bg-accent/40 hover:border-primary/60',
      )}
    >
      <div className="flex items-start gap-3">
        <div className="min-w-0 pr-16">
          <div className="flex items-center gap-2">
            {isNew ? (
              <span className="shrink-0 rounded-full bg-highlight px-1.5 font-medium text-[11px] text-highlight-foreground">
                Nova
              </span>
            ) : null}
            <h2 className="truncate font-medium">
              <Link
                href={href}
                scroll={false}
                aria-current={selected ? 'true' : undefined}
                className="outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:ring-3 focus-visible:after:ring-ring/50"
              >
                {job.title}
              </Link>
            </h2>
          </div>
          <p className="mt-0.5 truncate text-muted-foreground text-sm">{job.company.name}</p>
        </div>
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-muted-foreground text-xs">
        <MatchBadge match={job.match} />
        {job.seniority ? (
          <Badge variant="secondary">{SENIORITY_LABELS[job.seniority]}</Badge>
        ) : null}
        {location ? (
          <span className="flex items-center gap-1">
            <MapPin className="size-3 shrink-0" aria-hidden="true" />
            {location}
          </span>
        ) : null}
        {job.salary ? (
          <span className="flex items-center gap-1 tabular-nums">
            <Wallet className="size-3 shrink-0" aria-hidden="true" />
            {formatSalary(job.salary)}
          </span>
        ) : null}
      </div>
      <QualityBadges quality={job.quality} className="mt-2" />
      <SkillChips skills={job.skills} levels={levels} max={4} className="mt-2.5" />
      <div className="mt-2 flex items-center gap-2 text-muted-foreground text-xs">
        {sources.map((source) => (
          <span key={source.key}>{sourceLabel(source)}</span>
        ))}
        <span aria-hidden="true">·</span>
        <span>{jobDateLabel(job)}</span>
      </div>

      <div className="absolute top-3 right-3 z-10 flex gap-0.5">
        {job.inList ? null : <QuickDismiss job={job} onDismissed={onDismissed} />}
        <QuickSave job={job} />
      </div>
    </div>
  )
}

/** "Descartar" (not interested) or, in the "Descartadas" view, "Restaurar". */
function QuickDismiss({
  job,
  onDismissed,
}: {
  job: JobSummary
  onDismissed: (job: JobSummary) => void
}) {
  const dismissJob = useDismissJob(job.id)
  const restoreJob = useRestoreJob(job.id)
  const pending = dismissJob.isPending || restoreJob.isPending

  if (job.dismissed) {
    return (
      <Button
        variant="ghost"
        size="icon-sm"
        className="text-muted-foreground"
        onClick={() => restoreJob.mutate()}
        disabled={pending}
        aria-label={`Restaurar “${job.title}” em Descobrir`}
        title="Restaurar"
      >
        <RotateCcw aria-hidden="true" />
      </Button>
    )
  }
  return (
    <Button
      variant="ghost"
      size="icon-sm"
      className="text-muted-foreground"
      onClick={() => {
        dismissJob.mutate()
        onDismissed(job)
      }}
      disabled={pending}
      aria-label={`Descartar “${job.title}” (não tenho interesse)`}
      title="Descartar (não tenho interesse)"
    >
      <EyeOff aria-hidden="true" />
    </Button>
  )
}

function QuickSave({ job }: { job: JobSummary }) {
  const saveJob = useSaveJob(job.id)
  const removeJob = useRemoveJob(job.id)
  const pending = saveJob.isPending || removeJob.isPending

  // Removing from the list deletes the application's progress: ask first when there is some.
  if (job.inList && job.tracking && job.tracking.status !== 'saved') {
    return (
      <AlertDialog>
        <AlertDialogTrigger
          render={
            <Button
              variant="ghost"
              size="icon-sm"
              className="text-primary"
              aria-label={`Remover “${job.title}” de Minhas vagas`}
            />
          }
        >
          <BookmarkCheck aria-hidden="true" />
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remover vaga da sua lista?</AlertDialogTitle>
            <AlertDialogDescription>
              “{job.title}” está como “{APPLICATION_STATUS_LABELS[job.tracking.status]}”. Ao
              remover, o acompanhamento (status, anotações e histórico) é apagado.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => removeJob.mutate()}
              disabled={removeJob.isPending}
            >
              Remover
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    )
  }

  return (
    <Button
      variant="ghost"
      size="icon-sm"
      className={job.inList ? 'text-primary' : 'text-muted-foreground'}
      onClick={() => (job.inList ? removeJob.mutate() : saveJob.mutate())}
      disabled={pending}
      aria-pressed={job.inList}
      aria-label={job.inList ? `Remover “${job.title}” de Minhas vagas` : `Salvar “${job.title}”`}
    >
      {job.inList ? <BookmarkCheck aria-hidden="true" /> : <Bookmark aria-hidden="true" />}
    </Button>
  )
}
