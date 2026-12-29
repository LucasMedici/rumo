'use client'

import {
  type ApplicationStatus,
  applicationStatuses,
  type JobDetail as JobDetailData,
} from '@rumo/contracts'
import { Check, ChevronDown } from 'lucide-react'
import { useState, useSyncExternalStore } from 'react'
import { TextareaField } from '@/components/form/textarea-field'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { cn } from '@/lib/utils'
import { useUpdateTracking } from '../api'
import { notesChanged, notesDrafts } from '../notes-draft'
import {
  APPLICATION_STATUS_BADGE,
  APPLICATION_STATUS_LABELS,
  describeEvent,
  formatDate,
} from '../tracking'

/** Status of the application, notes and history (jobs in "Minhas vagas"). */
export function TrackingPanel({ job }: { job: JobDetailData }) {
  const update = useUpdateTracking(job.id)
  const tracking = job.tracking
  if (!tracking) return null

  return (
    <Card>
      <CardHeader>
        <CardTitle>Acompanhamento</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-5">
        <div className="grid gap-2">
          <p className="font-medium text-sm" id={`status-label-${job.id}`}>
            Status da candidatura
          </p>
          <StatusMenu
            labelledBy={`status-label-${job.id}`}
            value={tracking.status}
            disabled={update.isPending}
            onChange={(status) => update.mutate({ status })}
          />
          {tracking.appliedAt ? (
            <p className="text-muted-foreground text-xs">
              Candidatura em {formatDate(tracking.appliedAt)}
            </p>
          ) : null}
        </div>

        <NotesField jobId={job.id} notes={job.notes} />

        {job.history.length > 0 ? (
          <section aria-labelledby={`history-${job.id}`}>
            <h3 id={`history-${job.id}`} className="mb-2 font-medium text-sm">
              Histórico
            </h3>
            <ol className="grid gap-2 border-l pl-4">
              {job.history.map((event) => (
                <li key={event.id} className="relative text-sm">
                  <span
                    className="absolute top-1.5 -left-[1.3rem] size-2 rounded-full bg-primary"
                    aria-hidden="true"
                  />
                  <span className="text-muted-foreground tabular-nums">
                    {formatDate(event.createdAt)}
                  </span>{' '}
                  · {describeEvent(event)}
                </li>
              ))}
            </ol>
          </section>
        ) : null}

        {update.isError ? (
          <p className="text-destructive text-sm">Não foi possível salvar agora. Tente de novo.</p>
        ) : null}
      </CardContent>
    </Card>
  )
}

/** The app's own menu (a native <select> opens with the system's colours, outside the theme). */
function StatusMenu({
  value,
  onChange,
  disabled,
  labelledBy,
}: {
  value: ApplicationStatus
  onChange: (value: ApplicationStatus) => void
  disabled: boolean
  labelledBy: string
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        disabled={disabled}
        aria-labelledby={labelledBy}
        render={<Button variant="outline" className="justify-self-start" />}
      >
        <span
          className={cn('size-2 rounded-full', APPLICATION_STATUS_BADGE[value])}
          aria-hidden="true"
        />
        {APPLICATION_STATUS_LABELS[value]}
        <ChevronDown aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="min-w-48">
        <DropdownMenuRadioGroup
          value={value}
          onValueChange={(next) => {
            if (next && next !== value) onChange(next as ApplicationStatus)
          }}
        >
          {applicationStatuses.map((status) => (
            <DropdownMenuRadioItem key={status} value={status}>
              {APPLICATION_STATUS_LABELS[status]}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/**
 * Free notes, saved with a button (no surprise autosave while typing). What wasn't saved stays as a
 * draft of that job.
 */
function NotesField({ jobId, notes }: { jobId: string; notes: string | null }) {
  const update = useUpdateTracking(jobId)
  const [saved, setSaved] = useState(false)
  const draft = useSyncExternalStore(
    notesDrafts.subscribe,
    () => notesDrafts.get(jobId),
    () => undefined,
  )
  const text = draft ?? notes ?? ''
  const changed = notesChanged(text, notes)

  return (
    <div className="grid gap-2">
      <TextareaField
        name={`notes-${jobId}`}
        label="Anotações"
        rows={4}
        maxLength={10_000}
        placeholder="Ex.: falei com a recrutadora Ana; entrevista técnica dia 10, às 14h."
        value={text}
        onChange={(event) => {
          notesDrafts.set(jobId, event.target.value, notes)
          setSaved(false)
        }}
      />
      <div className="flex items-center gap-3">
        <Button
          variant="outline"
          size="sm"
          disabled={!changed || update.isPending}
          onClick={() =>
            update.mutate(
              { notes: text.trim() || null },
              {
                onSuccess: () => setSaved(true),
              },
            )
          }
        >
          {update.isPending ? 'Salvando…' : 'Salvar anotações'}
        </Button>
        {changed && !update.isPending ? (
          <span className="text-muted-foreground text-xs">Ainda não salvo</span>
        ) : null}
        {saved && !changed ? (
          <span className="flex items-center gap-1 text-muted-foreground text-xs">
            <Check className="size-3.5 text-primary" aria-hidden="true" />
            Salvo
          </span>
        ) : null}
      </div>
    </div>
  )
}
