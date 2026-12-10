'use client'

import { Combobox } from '@base-ui/react/combobox'
import { useQuery } from '@tanstack/react-query'
import { MapPin, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { FieldShell } from '@/components/form/field-shell'
import { cn } from '@/lib/utils'
import { findLocations, type LocationData, locationOptions } from '../locations'

/** Every Brazilian city and the countries, loaded once (a static file, ~30 KB compressed). */
function useLocationOptions() {
  return useQuery({
    queryKey: ['locations'],
    queryFn: async () => {
      const response = await fetch('/data/locations.json')
      if (!response.ok) throw new Error(`locations.json: ${response.status}`)
      return locationOptions((await response.json()) as LocationData)
    },
    staleTime: Number.POSITIVE_INFINITY,
    gcTime: Number.POSITIVE_INFINITY,
  })
}

type Props = {
  name: string
  label: string
  defaultValue?: string | null | undefined
  placeholder?: string
  hint?: string
  errors?: string[] | undefined
}

/**
 * A place picked from the list (Brazilian city or country), never free text. The value goes to
 * the form through a hidden input with `name`; a value saved before the list existed is kept
 * until the user picks another one.
 */
export function LocationField({
  name,
  label,
  defaultValue,
  placeholder = 'Digite a cidade ou o país…',
  hint,
  errors,
}: Props) {
  const { data: options, isPending, isError } = useLocationOptions()
  const [value, setValue] = useState<string | null>(defaultValue ?? null)
  const [query, setQuery] = useState(defaultValue ?? '')
  const [open, setOpen] = useState(false)
  const items = useMemo(
    () => (options && query !== value ? findLocations(options, query) : []),
    [options, query, value],
  )
  // Typed something that isn't the chosen place: there is a list or a message to show. Otherwise
  // the popup stays closed (an empty one shows up as a stray line under the field).
  const searching = query.trim() !== '' && query !== value

  return (
    <FieldShell name={name} label={label} errors={errors} hint={hint}>
      {(a11y) => (
        <Combobox.Root
          open={open && searching}
          onOpenChange={setOpen}
          items={items}
          filter={null}
          value={value}
          onValueChange={(next) => setValue(next)}
          inputValue={query}
          onInputValueChange={(next) => {
            setQuery(next)
            if (!next.trim()) setValue(null) // erasing the text clears the place
          }}
          name={name}
        >
          <div className="relative">
            <MapPin
              className="pointer-events-none absolute inset-y-0 left-2.5 my-auto size-4 text-muted-foreground"
              aria-hidden="true"
            />
            <Combobox.Input
              {...a11y}
              placeholder={placeholder}
              autoComplete="off"
              className={cn(
                'h-8 w-full min-w-0 rounded-lg border border-input bg-transparent py-1 pr-8 pl-8 text-base outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 md:text-sm dark:bg-input/30',
              )}
            />
            {value ? (
              <Combobox.Clear
                aria-label="Limpar local"
                className="absolute inset-y-0 right-1.5 my-auto flex size-6 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <X className="size-3.5" aria-hidden="true" />
              </Combobox.Clear>
            ) : null}
          </div>
          <Combobox.Portal>
            <Combobox.Positioner sideOffset={4} className="isolate z-50 outline-none">
              <Combobox.Popup className="max-h-72 w-(--anchor-width) overflow-y-auto rounded-lg bg-popover p-1 text-popover-foreground shadow-md outline-none ring-1 ring-foreground/10">
                <Combobox.Empty className="px-2 py-1.5 text-muted-foreground text-sm empty:hidden">
                  {isPending
                    ? 'Carregando lugares…'
                    : isError
                      ? 'Não foi possível carregar a lista de lugares.'
                      : 'Nenhuma cidade ou país com esse nome.'}
                </Combobox.Empty>
                <Combobox.List>
                  {(item: string) => (
                    <Combobox.Item
                      key={item}
                      value={item}
                      className="flex cursor-default select-none items-center rounded-md px-2 py-1.5 text-sm outline-hidden data-highlighted:bg-accent data-highlighted:text-accent-foreground"
                    >
                      {item}
                    </Combobox.Item>
                  )}
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      )}
    </FieldShell>
  )
}
