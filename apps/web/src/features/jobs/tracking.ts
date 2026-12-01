import type { ApplicationEvent, ApplicationStatus } from '@rumo/contracts'

/** Order = the usual path of an application (used by the menu and the filter chips). */
export const APPLICATION_STATUS_LABELS: Record<ApplicationStatus, string> = {
  saved: 'Salva',
  applied: 'Candidatei',
  interviewing: 'Em entrevista',
  offer: 'Proposta',
  rejected: 'Não avançou',
  withdrawn: 'Desisti',
}

/**
 * Badge colours (tokens): the active steps stand out in green, an offer gets the lime highlight
 * (rare and meaningful), closed processes go quiet.
 */
export const APPLICATION_STATUS_BADGE: Record<ApplicationStatus, string> = {
  saved: 'bg-secondary text-secondary-foreground',
  applied: 'bg-accent text-accent-foreground',
  interviewing: 'bg-accent text-accent-foreground',
  offer: 'bg-highlight text-highlight-foreground',
  rejected: 'bg-muted text-muted-foreground',
  withdrawn: 'bg-muted text-muted-foreground',
}

const date = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' })

/** "03/12/2026" */
export function formatDate(iso: string): string {
  return date.format(new Date(iso))
}

/** One line of the history: "Salva", "Candidatei", "Saiu de Em entrevista para Proposta"… */
export function describeEvent(event: Pick<ApplicationEvent, 'fromStatus' | 'toStatus'>): string {
  if (event.fromStatus === null) {
    return event.toStatus === 'saved'
      ? 'Entrou em Minhas vagas'
      : `Entrou em Minhas vagas como “${APPLICATION_STATUS_LABELS[event.toStatus]}”`
  }
  return APPLICATION_STATUS_LABELS[event.toStatus]
}
