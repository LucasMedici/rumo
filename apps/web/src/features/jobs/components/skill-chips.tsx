import { type SkillLevel, skillName } from '@rumo/contracts'
import { Check } from 'lucide-react'
import { SKILL_LEVEL_LABELS } from '@/features/profile/match'
import { cn } from '@/lib/utils'

type Props = {
  skills: string[]
  /** The user's level in each technology (from the profile): known ones stand out. */
  levels?: Map<string, SkillLevel>
  /** Show only the first ones ("+3" for the rest). */
  max?: number
  size?: 'sm' | 'md'
  className?: string
}

/** How each level looks: experience stands out in green; learning and wanting to learn are hints. */
const LEVEL_CLASS: Record<SkillLevel, string> = {
  experienced: 'border-primary/50 bg-accent text-accent-foreground',
  learning: 'border-dashed border-primary/50 text-foreground',
  want_to_learn: 'border-dotted text-foreground',
}

/** Technologies of a job as chips (cards and detail), marking what the user knows. */
export function SkillChips({ skills, levels, max, size = 'sm', className }: Props) {
  if (skills.length === 0) return null
  const shown = max ? skills.slice(0, max) : skills
  const rest = skills.length - shown.length
  const text = size === 'sm' ? 'text-[11px] px-1.5 py-0.5' : 'text-xs px-2 py-1'

  return (
    <ul className={cn('flex flex-wrap gap-1.5', className)} aria-label="Tecnologias">
      {shown.map((skill) => {
        const level = levels?.get(skill)
        return (
          <li
            key={skill}
            title={level ? SKILL_LEVEL_LABELS[level] : undefined}
            className={cn(
              'flex items-center gap-1 rounded-md border leading-none',
              text,
              level ? LEVEL_CLASS[level] : 'text-muted-foreground',
            )}
          >
            {level === 'experienced' ? <Check className="size-3" aria-hidden="true" /> : null}
            {skillName(skill)}
            {level ? <span className="sr-only"> ({SKILL_LEVEL_LABELS[level]})</span> : null}
          </li>
        )
      })}
      {rest > 0 ? (
        <li className={cn('text-muted-foreground leading-none', text)}>+{rest}</li>
      ) : null}
    </ul>
  )
}
