'use client'

import { type Profile, searchLocations, updateProfileSchema } from '@rumo/contracts'
import { Check } from 'lucide-react'
import { useState } from 'react'
import { CheckChips } from '@/components/form/check-chips'
import { FormField } from '@/components/form/form-field'
import { FormMessage } from '@/components/form/form-message'
import { TextareaField } from '@/components/form/textarea-field'
import { Button } from '@/components/ui/button'
import { SENIORITY_LABELS, WORK_MODE_LABELS } from '@/features/jobs/format'
import {
  LOCATION_HINTS,
  LOCATION_LABELS,
  parseList,
  SENIORITY_OPTIONS,
  WORK_MODE_OPTIONS,
} from '@/features/searches/format'
import { SectionCard } from '../section-card'
import { useSaveSection } from '../section-dialog'

/** What the user is looking for: weighs in the Match Score, never shows in a resume. */
export function PreferencesSection({ profile }: { profile: Profile }) {
  return (
    <SectionCard
      title="O que você procura"
      description="Só para você: pesa na nota de compatibilidade das vagas e não aparece nos currículos."
    >
      {/* No key on updatedAt: saving another section must not discard edits made here. */}
      <PreferencesForm profile={profile} />
    </SectionCard>
  )
}

function PreferencesForm({ profile }: { profile: Profile }) {
  const { save, pending, error, setError } = useSaveSection()
  const [dirty, setDirty] = useState(false)
  const [saved, setSaved] = useState(false)

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(undefined)
    const data = new FormData(event.currentTarget)
    const parsed = updateProfileSchema.safeParse({
      targetSeniorities: data.getAll('targetSeniorities').map(String),
      locations: data.getAll('locations').map(String),
      workModes: data.getAll('workModes').map(String),
      targetRoles: parseList(String(data.get('targetRoles') ?? '')),
      blockedCompanies: parseList(String(data.get('blockedCompanies') ?? '')),
    })
    if (!parsed.success) {
      setError(
        'Confira os campos: até 10 cargos de interesse (60 caracteres cada) e até 50 empresas a evitar.',
      )
      return
    }
    if (await save(parsed.data)) {
      setDirty(false)
      setSaved(true)
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      onChange={() => {
        setDirty(true)
        setSaved(false)
      }}
      className="grid gap-5"
      noValidate
    >
      <FormMessage error={error} />
      <CheckChips
        name="targetSeniorities"
        legend="Senioridade"
        options={SENIORITY_OPTIONS.map((value) => ({ value, label: SENIORITY_LABELS[value] }))}
        defaultValue={profile.targetSeniorities}
      />
      <CheckChips
        name="locations"
        legend="Onde"
        options={searchLocations.map((value) => ({
          value,
          label: LOCATION_LABELS[value],
          hint: LOCATION_HINTS[value],
        }))}
        defaultValue={profile.locations}
      />
      <CheckChips
        name="workModes"
        legend="Modalidade"
        options={WORK_MODE_OPTIONS.map((value) => ({ value, label: WORK_MODE_LABELS[value] }))}
        defaultValue={profile.workModes}
      />
      <FormField
        name="targetRoles"
        label="Cargos de interesse"
        placeholder="Ex.: Backend, FDE, AI Engineer"
        hint="Separe por vírgula. Conta pontos na compatibilidade quando o título da vaga tem um deles."
        defaultValue={profile.targetRoles.join(', ')}
      />
      <TextareaField
        name="blockedCompanies"
        label="Empresas a evitar"
        rows={2}
        placeholder="Ex.: Micro1, Mercor, Turing"
        hint="Separe por vírgula. As vagas dessas empresas somem do Descobrir e não são guardadas nas próximas buscas."
        defaultValue={profile.blockedCompanies.join(', ')}
      />
      <div className="flex items-center justify-end gap-3">
        {saved && !dirty ? (
          <span className="flex items-center gap-1 text-muted-foreground text-sm">
            <Check className="size-3.5 text-primary" aria-hidden="true" />
            Preferências salvas
          </span>
        ) : null}
        <Button type="submit" disabled={pending || !dirty}>
          {pending ? 'Salvando…' : 'Salvar preferências'}
        </Button>
      </div>
    </form>
  )
}
