'use client'

import type { JobSummary } from '@rumo/contracts'
import { Building2, MapPin, Wallet } from 'lucide-react'
import Link from 'next/link'
import { Badge } from '@/components/ui/badge'
import { useProfile } from '@/features/profile/api'
import { skillLevels } from '@/features/profile/match'
import { cn } from '@/lib/utils'
import { formatLocation, formatSalary, jobDateLabel, SENIORITY_LABELS } from '../format'
import { APPLICATION_STATUS_BADGE, APPLICATION_STATUS_LABELS } from '../tracking'
import { MatchBadge } from './match-badge'
import { QualityBadges } from './quality-badges'
import { SkillChips } from './skill-chips'

export function JobCard({ job }: { job: JobSummary }) {
  const location = formatLocation(job)
  const levels = skillLevels(useProfile().data?.skills)

  return (
    <Link
      href={`/jobs/${job.id}`}
      className="group block rounded-xl border bg-card p-4 transition-colors hover:border-foreground/20 hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-3">
        <div className="min-w-0">
          <h2 className="truncate font-medium group-hover:underline group-hover:underline-offset-4">
            {job.title}
          </h2>
          <p className="mt-0.5 flex items-center gap-1.5 text-muted-foreground text-sm">
            <Building2 className="size-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">{job.company.name}</span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
          <MatchBadge match={job.match} />
          {job.tracking ? (
            <span
              className={cn(
                'rounded-full px-2 py-0.5 font-medium text-xs',
                APPLICATION_STATUS_BADGE[job.tracking.status],
              )}
            >
              {APPLICATION_STATUS_LABELS[job.tracking.status]}
            </span>
          ) : null}
          {job.status === 'closed' ? <Badge variant="outline">Encerrada</Badge> : null}
          {job.seniority ? (
            <Badge variant="secondary">{SENIORITY_LABELS[job.seniority]}</Badge>
          ) : null}
        </div>
      </div>

      <QualityBadges quality={job.quality} className="mt-3" />
      <SkillChips skills={job.skills} levels={levels} max={5} className="mt-3" />
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-muted-foreground text-sm">
        {location ? (
          <span className="flex items-center gap-1.5">
            <MapPin className="size-3.5 shrink-0" aria-hidden="true" />
            {location}
          </span>
        ) : null}
        {job.salary ? (
          <span className="flex items-center gap-1.5">
            <Wallet className="size-3.5 shrink-0" aria-hidden="true" />
            {formatSalary(job.salary)}
          </span>
        ) : null}
        <span className="ml-auto text-xs">{jobDateLabel(job)}</span>
      </div>
    </Link>
  )
}
