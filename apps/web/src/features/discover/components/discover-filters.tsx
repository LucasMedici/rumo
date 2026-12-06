'use client'

import {
  searchLocations,
  seniorities,
  skillName,
  sourceKeys,
  UNKNOWN,
  workModes,
} from '@rumo/contracts'
import { ArrowDownUp, ChevronDown, EyeOff, Search, Sparkles, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { SENIORITY_LABELS, WORK_MODE_LABELS } from '@/features/jobs/format'
import { useSearches } from '@/features/searches/api'
import { LOCATION_LABELS, SOURCE_LABELS } from '@/features/searches/format'
import { cn } from '@/lib/utils'
import { activeFilterCount, type DiscoverFilters, EMPTY_FILTERS } from '../filters'

type Option = { value: string; label: string }

const NOT_INFORMED = { value: UNKNOWN, label: 'Não informada' }
/** Levels people search for (manager/principal are rare and stay out of the menu). */
const SENIORITY_OPTIONS: Option[] = [
  ...(['intern', 'junior', 'mid', 'senior', 'staff', 'lead'] as const)
    .filter((value) => seniorities.includes(value))
    .map((value) => ({ value, label: SENIORITY_LABELS[value] })),
  NOT_INFORMED,
]
const WORK_MODE_OPTIONS: Option[] = [
  ...workModes.map((value) => ({ value, label: WORK_MODE_LABELS[value] })),
  { ...NOT_INFORMED, label: 'Não informada' },
]
const LOCATION_OPTIONS: Option[] = searchLocations.map((value) => ({
  value,
  label: LOCATION_LABELS[value],
}))
const SOURCE_OPTIONS: Option[] = sourceKeys.map((value) => ({
  value,
  label: SOURCE_LABELS[value] ?? value,
}))

type Props = {
  filters: DiscoverFilters
  onChange: (filters: DiscoverFilters) => void
  /** Technologies of the current results, most common first (from the API). */
  skillCounts: { skill: string; count: number }[]
  /** Whether there was a "Buscar vagas" yet ("Só novas" needs one). */
  hasLatestSearch: boolean
}

/** Search box + filter chips on top of the "Descobrir" list. */
export function FilterBar({ filters, onChange, skillCounts, hasLatestSearch }: Props) {
  const { data: searches } = useSearches()
  const active = searches?.filter((search) => search.enabled) ?? []
  const set = (change: Partial<DiscoverFilters>) => onChange({ ...filters, ...change })

  return (
    <div className="grid shrink-0 gap-2">
      <SearchBox value={filters.q} onChange={(q) => set({ q })} />
      {/* One scrollable row on small screens; wraps on wide ones. */}
      <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 lg:flex-wrap lg:overflow-visible">
        <SingleChoice
          label="Busca"
          allLabel="Todas as buscas"
          value={filters.searchId}
          options={active.map((search) => ({ value: search.id, label: search.name }))}
          onChange={(searchId) => set({ searchId })}
        />
        <MultiChoice
          label="Senioridade"
          options={SENIORITY_OPTIONS}
          value={filters.seniority}
          onChange={(seniority) => set({ seniority })}
        />
        <MultiChoice
          label="Onde"
          options={LOCATION_OPTIONS}
          value={filters.location}
          onChange={(location) => set({ location })}
        />
        <MultiChoice
          label="Modalidade"
          options={WORK_MODE_OPTIONS}
          value={filters.workMode}
          onChange={(workMode) => set({ workMode })}
        />
        <MultiChoice
          label="Tecnologia"
          options={skillOptions(skillCounts, filters.skill)}
          value={filters.skill}
          onChange={(skill) => set({ skill })}
          scrollable
        />
        <MultiChoice
          label="Fonte"
          options={SOURCE_OPTIONS}
          value={filters.source}
          onChange={(source) => set({ source })}
        />
        <Button
          variant="outline"
          size="sm"
          aria-pressed={filters.newOnly}
          disabled={!hasLatestSearch && !filters.newOnly}
          title={hasLatestSearch ? undefined : 'Disponível depois da primeira busca'}
          onClick={() => set({ newOnly: !filters.newOnly })}
          className={cn('shrink-0', filters.newOnly && chipActive)}
        >
          <Sparkles aria-hidden="true" />
          Só novas
        </Button>
        <Button
          variant="outline"
          size="sm"
          aria-pressed={filters.dismissed}
          onClick={() => set({ dismissed: !filters.dismissed })}
          className={cn('shrink-0', filters.dismissed && chipActive)}
        >
          <EyeOff aria-hidden="true" />
          Descartadas
        </Button>
        {activeFilterCount(filters) > 0 ? (
          <Button
            variant="ghost"
            size="sm"
            className="shrink-0"
            onClick={() => onChange({ ...EMPTY_FILTERS, sort: filters.sort })}
          >
            <X aria-hidden="true" />
            Limpar
          </Button>
        ) : null}
      </div>
    </div>
  )
}

const SORT_LABELS: Record<DiscoverFilters['sort'], string> = {
  recent: 'Mais recentes',
  match: 'Mais compatíveis',
}

/** "Mais recentes" / "Mais compatíveis" (Match Score), next to the result count. */
export function SortMenu({
  value,
  onChange,
  canSortByMatch,
}: {
  value: DiscoverFilters['sort']
  onChange: (sort: DiscoverFilters['sort']) => void
  /** Without a profile there is no score to sort by. */
  canSortByMatch: boolean
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={<Button variant="ghost" size="xs" className="text-muted-foreground" />}
      >
        <ArrowDownUp aria-hidden="true" />
        <span className="sr-only">Ordenar por: </span>
        {SORT_LABELS[value]}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-52">
        <DropdownMenuRadioGroup
          value={value}
          onValueChange={(next) => onChange(next === 'match' ? 'match' : 'recent')}
        >
          <DropdownMenuRadioItem value="recent">{SORT_LABELS.recent}</DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="match" disabled={!canSortByMatch}>
            {SORT_LABELS.match}
          </DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
        {canSortByMatch ? null : (
          <p className="px-2 py-1.5 text-muted-foreground text-xs">
            Preencha o Perfil para ordenar por compatibilidade.
          </p>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** A chosen filter looks like a selected item (accent), never like the primary action. */
const chipActive = 'border-primary/60 bg-accent text-accent-foreground hover:bg-accent'

/** Updates the list while typing, a moment after the last key (one request per pause). */
function SearchBox({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const [text, setText] = useState(value)
  useEffect(() => setText(value), [value]) // "Limpar" and links change it from outside
  useEffect(() => {
    if (text === value) return
    const timer = setTimeout(() => onChange(text), 300)
    return () => clearTimeout(timer)
  }, [text, value, onChange])

  return (
    <div className="relative">
      <Search
        className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
        aria-hidden="true"
      />
      <Input
        type="search"
        value={text}
        onChange={(event) => setText(event.target.value)}
        placeholder="Buscar por cargo ou empresa…"
        aria-label="Buscar por cargo ou empresa"
        className="h-9 pl-8"
        maxLength={100}
      />
    </div>
  )
}

/** "Node.js · 23", most common first; chosen ones stay listed even if no job has them now. */
function skillOptions(counts: { skill: string; count: number }[], chosen: string[]): Option[] {
  const listed = new Set(counts.map((entry) => entry.skill))
  return [
    ...chosen.filter((skill) => !listed.has(skill)).map((skill) => ({ skill, count: 0 })),
    ...counts,
  ].map(({ skill, count }) => ({ value: skill, label: `${skillName(skill)} · ${count}` }))
}

function MultiChoice({
  label,
  options,
  value,
  onChange,
  scrollable = false,
}: {
  label: string
  options: Option[]
  value: string[]
  onChange: (value: string[]) => void
  /** Long lists (technologies) scroll inside the menu. */
  scrollable?: boolean
}) {
  const chosen = options.filter((option) => value.includes(option.value))
  const summary =
    chosen.length === 0
      ? label
      : chosen.length === 1
        ? (chosen[0]?.label.split(' · ')[0] ?? label)
        : `${label} · ${chosen.length}`

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="outline"
            size="sm"
            className={cn('shrink-0', chosen.length > 0 && chipActive)}
          />
        }
      >
        {summary}
        <ChevronDown aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        className={cn('min-w-48', scrollable && 'max-h-80 overflow-y-auto')}
      >
        {options.length === 0 ? (
          <p className="px-2 py-1.5 text-muted-foreground text-sm">Nenhuma nas vagas atuais</p>
        ) : null}
        {options.map((option) => (
          <DropdownMenuCheckboxItem
            key={option.value}
            checked={value.includes(option.value)}
            onCheckedChange={(checked) =>
              onChange(
                checked
                  ? [...value, option.value]
                  : value.filter((current) => current !== option.value),
              )
            }
          >
            {option.label}
          </DropdownMenuCheckboxItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function SingleChoice({
  label,
  allLabel,
  options,
  value,
  onChange,
}: {
  label: string
  allLabel: string
  options: Option[]
  value: string | null
  onChange: (value: string | null) => void
}) {
  const chosen = options.find((option) => option.value === value)
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="outline"
            size="sm"
            className={cn('max-w-64 shrink-0', chosen && chipActive)}
          />
        }
      >
        <span className="truncate">{chosen?.label ?? label}</span>
        <ChevronDown aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="min-w-56">
        <DropdownMenuRadioGroup
          value={value ?? ''}
          onValueChange={(next) => onChange(next ? String(next) : null)}
        >
          <DropdownMenuRadioItem value="">{allLabel}</DropdownMenuRadioItem>
          {options.map((option) => (
            <DropdownMenuRadioItem key={option.value} value={option.value}>
              {option.label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
