'use client'

import { searchLocations, seniorities, sourceKeys, UNKNOWN, workModes } from '@rumo/contracts'
import { ChevronDown, EyeOff, Search, Sparkles, X } from 'lucide-react'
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
  /** Whether there was a "Buscar vagas" yet ("Só novas" needs one). */
  hasLatestSearch: boolean
}

/** Search box + filter chips on top of the "Descobrir" list. */
export function FilterBar({ filters, onChange, hasLatestSearch }: Props) {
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
            onClick={() => onChange(EMPTY_FILTERS)}
          >
            <X aria-hidden="true" />
            Limpar
          </Button>
        ) : null}
      </div>
    </div>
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

function MultiChoice({
  label,
  options,
  value,
  onChange,
}: {
  label: string
  options: Option[]
  value: string[]
  onChange: (value: string[]) => void
}) {
  const chosen = options.filter((option) => value.includes(option.value))
  const summary =
    chosen.length === 0
      ? label
      : chosen.length === 1
        ? chosen[0]?.label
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
      <DropdownMenuContent align="start" className="min-w-48">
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
