import { cn } from '@/lib/utils'

type Option = { value: string; label: string; hint?: string }

type Props = {
  name: string
  legend: string
  options: Option[]
  defaultValue?: readonly string[]
  hint?: string
  errors?: string[] | undefined
}

/**
 * Multiple choice as pill-shaped checkboxes (native inputs: keyboard and screen readers work as
 * usual; the values are read with `FormData.getAll(name)`).
 */
export function CheckChips({ name, legend, options, defaultValue = [], hint, errors }: Props) {
  const message = errors?.[0]
  const describedBy = message ? `${name}-error` : hint ? `${name}-hint` : undefined
  return (
    <fieldset className="grid gap-2" aria-describedby={describedBy}>
      <legend className="mb-2 font-medium text-sm leading-none">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <label key={option.value} className="cursor-pointer" title={option.hint}>
            <input
              type="checkbox"
              name={name}
              value={option.value}
              defaultChecked={defaultValue.includes(option.value)}
              className="peer sr-only"
            />
            <span
              className={cn(
                'inline-flex h-8 items-center rounded-full border px-3 text-sm transition-colors',
                'text-muted-foreground hover:bg-muted hover:text-foreground',
                'peer-checked:border-primary peer-checked:bg-accent peer-checked:text-accent-foreground',
                'peer-focus-visible:ring-2 peer-focus-visible:ring-ring',
              )}
            >
              {option.label}
            </span>
          </label>
        ))}
      </div>
      {message ? (
        <p id={`${name}-error`} className="text-destructive text-sm">
          {message}
        </p>
      ) : hint ? (
        <p id={`${name}-hint`} className="text-muted-foreground text-sm">
          {hint}
        </p>
      ) : null}
    </fieldset>
  )
}
