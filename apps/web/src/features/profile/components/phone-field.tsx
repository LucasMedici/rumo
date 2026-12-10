'use client'

import { useState } from 'react'
import { FieldShell } from '@/components/form/field-shell'
import { cn } from '@/lib/utils'
import { formatNationalPhone } from '../format'

type Props = {
  name: string
  label: string
  defaultValue?: string | null | undefined
  errors?: string[] | undefined
}

/**
 * Brazilian phone with a fixed +55 and the mask "(11) 93472-3219". The form gets the masked
 * number; `toInternationalPhone` turns it into "+55 11 93472-3219" before saving.
 */
export function PhoneField({ name, label, defaultValue, errors }: Props) {
  const [value, setValue] = useState(formatNationalPhone(defaultValue ?? ''))
  return (
    <FieldShell name={name} label={label} errors={errors}>
      {(a11y) => (
        <div
          className={cn(
            'flex h-8 w-full items-center rounded-lg border border-input transition-colors focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50 dark:bg-input/30',
            a11y['aria-invalid'] &&
              'border-destructive ring-3 ring-destructive/20 dark:border-destructive/50',
          )}
        >
          <span className="border-r px-2.5 text-muted-foreground text-sm tabular-nums">+55</span>
          <input
            {...a11y}
            name={name}
            type="tel"
            inputMode="tel"
            autoComplete="tel-national"
            placeholder="(11) 91234-5678"
            value={value}
            onChange={(event) => setValue(formatNationalPhone(event.target.value))}
            className="h-full min-w-0 flex-1 bg-transparent px-2.5 text-base tabular-nums outline-none placeholder:text-muted-foreground md:text-sm"
          />
        </div>
      )}
    </FieldShell>
  )
}
