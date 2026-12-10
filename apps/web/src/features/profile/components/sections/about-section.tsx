'use client'

import { type Profile, updateProfileSchema } from '@rumo/contracts'
import { useState } from 'react'
import { TextareaField } from '@/components/form/textarea-field'
import type { FieldErrors } from '@/features/jobs/form-errors'
import { profileFieldErrors } from '../../form-errors'
import { textOrNull } from '../../format'
import { EmptySection, SectionCard } from '../section-card'
import { SectionDialog, useSaveSection } from '../section-dialog'

/** Free text about the user: the base of the resume's summary. */
export function AboutSection({ profile }: { profile: Profile }) {
  const [editing, setEditing] = useState(false)
  const { save, pending, error } = useSaveSection()
  const [errors, setErrors] = useState<FieldErrors>({})

  async function submit(data: FormData) {
    const parsed = updateProfileSchema.safeParse({ about: textOrNull(data.get('about')) })
    if (!parsed.success) {
      setErrors(profileFieldErrors(parsed.error))
      return false
    }
    setErrors({})
    return save(parsed.data)
  }

  return (
    <SectionCard
      title="Sobre"
      onEdit={profile.about ? () => setEditing(true) : undefined}
      editLabel="Editar o texto sobre você"
    >
      {profile.about ? (
        <p className="whitespace-pre-line text-pretty text-sm leading-relaxed">{profile.about}</p>
      ) : (
        <EmptySection
          text="Conte em poucas linhas quem você é, no que trabalha e o que busca. É a base do resumo dos currículos."
          actionLabel="Escrever sobre você"
          onAction={() => setEditing(true)}
        />
      )}
      <SectionDialog
        open={editing}
        onOpenChange={(next) => {
          if (!next) setErrors({})
          setEditing(next)
        }}
        title="Sobre"
        description="Os currículos adaptam este texto para cada vaga, sem inventar nada."
        onSubmit={submit}
        pending={pending}
        error={error}
        wide
      >
        <TextareaField
          name="about"
          label="Sobre você"
          rows={10}
          maxLength={2_600}
          placeholder="Ex.: Engenheiro de software com 6 anos de experiência em backend com Node.js…"
          hint="Até 2.600 caracteres, como no LinkedIn."
          defaultValue={profile.about ?? ''}
          errors={errors.about}
        />
      </SectionDialog>
    </SectionCard>
  )
}
