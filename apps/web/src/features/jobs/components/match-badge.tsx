import type { Match } from '@rumo/contracts'
import { cn } from '@/lib/utils'
import { MATCH_LEVEL_LABELS } from '../match'

const STYLES: Record<Match['level'], string> = {
  // Lime only for the strong signal ("match alto"), never for large areas.
  high: 'bg-highlight text-highlight-foreground',
  medium: 'border border-border text-foreground',
  low: 'border border-dashed border-border text-muted-foreground',
}

/** The Match Score as a small pill ("87%"). Nothing while the profile is empty. */
export function MatchBadge({ match, className }: { match: Match | null; className?: string }) {
  if (!match) return null
  const label = `Compatibilidade com o seu perfil: ${match.score}% (${MATCH_LEVEL_LABELS[match.level].toLowerCase()})`
  return (
    <span
      title={label}
      className={cn(
        'inline-flex h-5 shrink-0 items-center rounded-full px-1.5 font-medium text-[11px] tabular-nums',
        STYLES[match.level],
        className,
      )}
    >
      <span className="sr-only">{label}</span>
      <span aria-hidden="true">{match.score}%</span>
    </span>
  )
}
