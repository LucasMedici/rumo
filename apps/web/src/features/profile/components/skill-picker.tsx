'use client'

import { type SkillSlug, skillName } from '@rumo/contracts'
import { Plus, X } from 'lucide-react'
import { useId, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { searchSkills } from '../skill-search'

type Props = {
  label: string
  hint?: string
  value: SkillSlug[]
  onChange: (skills: SkillSlug[]) => void
  /** Offered first, before typing (e.g. the technologies already in the profile). */
  suggestions?: readonly SkillSlug[]
  max?: number
}

/** Technologies used in an experience or project: search the catalog, remove with the X. */
export function SkillPicker({ label, hint, value, onChange, suggestions = [], max = 30 }: Props) {
  const id = useId()
  const [query, setQuery] = useState('')
  const chosen = new Set<string>(value)
  const results = searchSkills(query, chosen, 6)
  const offered = query ? [] : suggestions.filter((skill) => !chosen.has(skill)).slice(0, 10)
  const full = value.length >= max

  const add = (skill: SkillSlug) => {
    if (full) return
    onChange([...value, skill])
    setQuery('')
  }

  return (
    <div className="grid gap-2">
      <Label htmlFor={id}>{label}</Label>
      {value.length > 0 ? (
        <ul className="flex flex-wrap gap-2" aria-label="Escolhidas">
          {value.map((skill) => (
            <li key={skill}>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => onChange(value.filter((entry) => entry !== skill))}
                aria-label={`Remover ${skillName(skill)}`}
              >
                {skillName(skill)}
                <X aria-hidden="true" />
              </Button>
            </li>
          ))}
        </ul>
      ) : null}
      <Input
        id={id}
        value={query}
        disabled={full}
        onChange={(event) => setQuery(event.target.value)}
        onKeyDown={(event) => {
          if (event.key !== 'Enter') return
          event.preventDefault() // never submit the dialog's form from the search box
          const first = results[0]
          if (first) add(first.slug)
        }}
        placeholder={full ? `Máximo de ${max}` : 'Buscar tecnologia (ex.: Node, Postgres)…'}
        aria-describedby={hint ? `${id}-hint` : undefined}
        className="h-9"
      />
      {results.length > 0 || offered.length > 0 ? (
        <ul className="flex flex-wrap gap-2" aria-label={query ? 'Resultados' : 'Sugestões'}>
          {(query ? results.map((skill) => skill.slug) : offered).map((skill) => (
            <li key={skill}>
              <Button type="button" variant="outline" size="sm" onClick={() => add(skill)}>
                <Plus aria-hidden="true" />
                {skillName(skill)}
              </Button>
            </li>
          ))}
        </ul>
      ) : query.trim() ? (
        <p className="text-muted-foreground text-sm">
          Nenhuma tecnologia com esse nome no Rumo ainda.
        </p>
      ) : null}
      {hint ? (
        <p id={`${id}-hint`} className="text-muted-foreground text-sm">
          {hint}
        </p>
      ) : null}
    </div>
  )
}
