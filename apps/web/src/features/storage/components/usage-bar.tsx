import type { StorageLevel } from '@rumo/contracts'
import { cn } from '@/lib/utils'
import { LEVEL_BAR_CLASS } from '../format'

type Props = { percent: number; level: StorageLevel; label: string; className?: string }

/**
 * Thin usage bar. A native <meter> (visually hidden) carries the value for screen readers; the
 * styled bar is decorative, because <meter> can't be themed consistently across browsers.
 */
export function UsageBar({ percent, level, label, className }: Props) {
  return (
    <div className={cn('h-1.5 w-full overflow-hidden rounded-full bg-muted', className)}>
      <meter className="sr-only" aria-label={label} min={0} max={100} value={percent} />
      {/* At least a sliver, so a tiny usage is still visible. */}
      <div
        aria-hidden="true"
        className={cn(
          'h-full rounded-full transition-[width] duration-500',
          LEVEL_BAR_CLASS[level],
        )}
        style={{ width: `${Math.max(percent, 1.5)}%` }}
      />
    </div>
  )
}
