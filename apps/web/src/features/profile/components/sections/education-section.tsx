'use client'

import { type Education, educationSchema, type Profile } from '@rumo/contracts'
import { useState } from 'react'
import { FormField } from '@/components/form/form-field'
import { TextareaField } from '@/components/form/textarea-field'
import type { FieldErrors } from '@/features/jobs/form-errors'
import { profileFieldErrors } from '../../form-errors'
import { formatPeriod, textOrNull } from '../../format'
import { MonthField } from '../month-field'
import { EmptySection, SectionCard, SectionItem } from '../section-card'
import { SectionDialog, useSaveSection } from '../section-dialog'

type Editing = Education | 'new' | null

/** Most recent first; courses without dates last. */
function sortEducation(items: readonly Education[]): Education[] {
  const key = (item: Education) => item.endDate ?? item.startDate ?? ''
  return [...items].sort((a, b) => key(b).localeCompare(key(a)))
}

export function EducationSection({ profile }: { profile: Profile }) {
  const [editing, setEditing] = useState<Editing>(null)
  const items = sortEducation(profile.education)
  const current = editing === 'new' ? null : editing

  return (
    <SectionCard title="Formação" onAdd={() => setEditing('new')} addLabel="Adicionar formação">
      {items.length === 0 ? (
        <EmptySection
          text="Graduação, pós, MBA, cursos técnicos."
          actionLabel="Adicionar formação"
          onAction={() => setEditing('new')}
        />
      ) : (
        <ul className="grid gap-4">
          {items.map((item) => (
            <SectionItem
              key={item.id}
              editLabel={`Editar ${item.institution}`}
              onEdit={() => setEditing(item)}
            >
              <h3 className="font-medium">{item.institution}</h3>
              {item.degree || item.field ? (
                <p className="text-sm">{[item.degree, item.field].filter(Boolean).join(', ')}</p>
              ) : null}
              {formatPeriod(item.startDate, item.endDate) ? (
                <p className="text-muted-foreground text-sm">
                  {formatPeriod(item.startDate, item.endDate)}
                </p>
              ) : null}
              {item.description ? (
                <p className="whitespace-pre-line text-pretty text-sm">{item.description}</p>
              ) : null}
            </SectionItem>
          ))}
        </ul>
      )}
      <EducationForm
        key={current?.id ?? (editing ? 'new' : 'closed')}
        open={editing !== null}
        onClose={() => setEditing(null)}
        current={current}
        items={profile.education}
      />
    </SectionCard>
  )
}

function EducationForm({
  open,
  onClose,
  current,
  items,
}: {
  open: boolean
  onClose: () => void
  current: Education | null
  items: Education[]
}) {
  const { save, pending, error } = useSaveSection()
  const [errors, setErrors] = useState<FieldErrors>({})
  const saveList = (list: Education[]) => save({ education: sortEducation(list) })

  async function submit(data: FormData) {
    const parsed = educationSchema.safeParse({
      id: current?.id ?? crypto.randomUUID(),
      institution: String(data.get('institution') ?? ''),
      degree: textOrNull(data.get('degree')),
      field: textOrNull(data.get('field')),
      startDate: textOrNull(data.get('startDate')),
      endDate: textOrNull(data.get('endDate')),
      description: textOrNull(data.get('description')),
    })
    if (!parsed.success) {
      setErrors(profileFieldErrors(parsed.error))
      return false
    }
    setErrors({})
    return saveList([...items.filter((entry) => entry.id !== parsed.data.id), parsed.data])
  }

  return (
    <SectionDialog
      open={open}
      onOpenChange={(next) => !next && onClose()}
      title={current ? 'Editar formação' : 'Adicionar formação'}
      onSubmit={submit}
      pending={pending}
      error={error}
      onDelete={
        current ? () => saveList(items.filter((entry) => entry.id !== current.id)) : undefined
      }
      deleteLabel="Excluir formação"
    >
      <FormField
        name="institution"
        label="Instituição"
        placeholder="Ex.: Universidade de São Paulo"
        defaultValue={current?.institution ?? ''}
        errors={errors.institution}
        markRequired
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          name="degree"
          label="Diploma"
          placeholder="Ex.: Bacharelado"
          defaultValue={current?.degree ?? ''}
          errors={errors.degree}
        />
        <FormField
          name="field"
          label="Área de estudo"
          placeholder="Ex.: Ciência da Computação"
          defaultValue={current?.field ?? ''}
          errors={errors.field}
        />
        <MonthField
          name="startDate"
          label="Início"
          defaultValue={current?.startDate}
          errors={errors.startDate}
        />
        <MonthField
          name="endDate"
          label="Fim (ou previsão)"
          defaultValue={current?.endDate}
          errors={errors.endDate}
        />
      </div>
      <TextareaField
        name="description"
        label="Descrição"
        rows={3}
        placeholder="TCC, iniciação científica, destaques."
        defaultValue={current?.description ?? ''}
        errors={errors.description}
      />
    </SectionDialog>
  )
}
