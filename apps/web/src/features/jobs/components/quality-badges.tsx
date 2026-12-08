import type { Quality } from '@rumo/contracts'
import { Check, TriangleAlert } from 'lucide-react'
import { cn } from '@/lib/utils'
import { qualityBadgeLabel, qualityBadges } from '../quality'

/** Up to three signals about the posting ("Direto da empresa", "⚠ Só para os EUA"…). */
export function QualityBadges({ quality, className }: { quality: Quality; className?: string }) {
  const badges = qualityBadges(quality)
  if (badges.length === 0) return null
  return (
    <ul className={cn('flex flex-wrap gap-1.5', className)} aria-label="Sobre a vaga">
      {badges.map((signal) => (
        <li
          key={signal.key}
          className={cn(
            'inline-flex h-5 items-center gap-1 rounded-full border px-1.5 text-[11px]',
            signal.tone === 'warning'
              ? 'border-warning/40 text-warning'
              : 'border-border text-muted-foreground',
          )}
        >
          {signal.tone === 'warning' ? (
            <TriangleAlert className="size-3 shrink-0" aria-hidden="true" />
          ) : (
            <Check className="size-3 shrink-0 text-primary" aria-hidden="true" />
          )}
          {qualityBadgeLabel(signal)}
        </li>
      ))}
    </ul>
  )
}
