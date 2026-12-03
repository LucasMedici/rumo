'use client'

import {
  type ProfileSkill,
  type SkillLevel,
  type SkillSlug,
  skillLevels,
  skillName,
} from '@rumo/contracts'
import { ChevronDown, Plus, X } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { useDiscover } from '@/features/jobs/api'
import { cn } from '@/lib/utils'
import { SKILL_LEVEL_LABELS } from '../match'
import { searchSkills } from '../skill-search'

type Props = {
  value: ProfileSkill[]
  onChange: (skills: ProfileSkill[]) => void
}

/** The profile's technologies: search the catalog, quick-add the most asked ones, change levels. */
export function SkillsEditor({ value, onChange }: Props) {
  const [query, setQuery] = useState('')
  const [level, setLevel] = useState<SkillLevel>('experienced')
  const chosen = new Set<string>(value.map((entry) => entry.skill))
  const results = searchSkills(query, chosen)
  const popular = usePopularSkills(chosen)

  const add = (skill: SkillSlug) => {
    onChange([...value, { skill, level }])
    setQuery('')
  }
  const setSkillLevel = (skill: SkillSlug, next: SkillLevel) =>
    onChange(value.map((entry) => (entry.skill === skill ? { ...entry, level: next } : entry)))
  const remove = (skill: SkillSlug) => onChange(value.filter((entry) => entry.skill !== skill))

  return (
    <div className="grid gap-5">
      <div className="grid gap-3">
        <fieldset className="flex flex-wrap items-center gap-2">
          <legend className="sr-only">Nível ao adicionar</legend>
          <span className="text-muted-foreground text-sm">Adicionar como</span>
          {skillLevels.map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={level === option}
              onClick={() => setLevel(option)}
              className={cn(
                'rounded-full border px-3 py-1 text-sm transition-colors',
                level === option
                  ? 'border-primary/60 bg-accent text-accent-foreground'
                  : 'text-muted-foreground hover:bg-muted hover:text-foreground',
              )}
            >
              {SKILL_LEVEL_LABELS[option]}
            </button>
          ))}
        </fieldset>

        <div className="relative">
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault() // never submit the profile form from the search box
                const first = results[0]
                if (first) add(first.slug)
              }
            }}
            placeholder="Buscar tecnologia (ex.: Node, Postgres, Kafka, RAG)…"
            aria-label="Buscar tecnologia para adicionar"
            className="h-9"
          />
          {results.length > 0 ? (
            <ul className="mt-2 flex flex-wrap gap-2" aria-label="Resultados">
              {results.map((skill) => (
                <li key={skill.slug}>
                  <Button type="button" variant="outline" size="sm" onClick={() => add(skill.slug)}>
                    <Plus aria-hidden="true" />
                    {skill.name}
                  </Button>
                </li>
              ))}
            </ul>
          ) : query.trim() ? (
            <p className="mt-2 text-muted-foreground text-sm">
              Nenhuma tecnologia com esse nome no Rumo ainda.
            </p>
          ) : null}
        </div>

        {popular.length > 0 && !query ? (
          <div className="grid gap-2">
            <p className="text-muted-foreground text-xs">Mais pedidas nas suas vagas</p>
            <ul className="flex flex-wrap gap-2">
              {popular.map(({ skill, count }) => (
                <li key={skill}>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => add(skill as SkillSlug)}
                  >
                    <Plus aria-hidden="true" />
                    {skillName(skill)}
                    <span className="text-muted-foreground tabular-nums">{count}</span>
                  </Button>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>

      {skillLevels.map((group) => {
        const items = value.filter((entry) => entry.level === group)
        return (
          <section key={group} aria-label={SKILL_LEVEL_LABELS[group]} className="grid gap-2">
            <h3 className="font-medium text-sm">
              {SKILL_LEVEL_LABELS[group]}{' '}
              <span className="text-muted-foreground tabular-nums">{items.length}</span>
            </h3>
            {items.length === 0 ? (
              <p className="text-muted-foreground text-sm">Nenhuma ainda.</p>
            ) : (
              <ul className="flex flex-wrap gap-2">
                {items.map((entry) => (
                  <li key={entry.skill}>
                    <SkillChip
                      entry={entry}
                      onLevel={(next) => setSkillLevel(entry.skill, next)}
                      onRemove={() => remove(entry.skill)}
                    />
                  </li>
                ))}
              </ul>
            )}
          </section>
        )
      })}
    </div>
  )
}

function SkillChip({
  entry,
  onLevel,
  onRemove,
}: {
  entry: ProfileSkill
  onLevel: (level: SkillLevel) => void
  onRemove: () => void
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            type="button"
            variant="outline"
            size="sm"
            className={cn(entry.level === 'experienced' && 'border-primary/50 bg-accent')}
          />
        }
      >
        {skillName(entry.skill)}
        <ChevronDown aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="min-w-48">
        <DropdownMenuRadioGroup
          value={entry.level}
          onValueChange={(next) => next && onLevel(next as SkillLevel)}
        >
          {skillLevels.map((level) => (
            <DropdownMenuRadioItem key={level} value={level}>
              {SKILL_LEVEL_LABELS[level]}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={onRemove} variant="destructive">
          <X aria-hidden="true" />
          Remover
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** The technologies most asked for in the user's jobs ("Descobrir"), not in the profile yet. */
function usePopularSkills(chosen: ReadonlySet<string>) {
  const { data } = useDiscover()
  return (data?.pages[0]?.skillCounts ?? [])
    .filter((entry) => !chosen.has(entry.skill))
    .slice(0, 12)
}
