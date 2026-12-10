'use client'

import {
  type Experience,
  experienceSchema,
  type Profile,
  type SkillSlug,
  skillName,
  type WorkMode,
} from '@rumo/contracts'
import { useState } from 'react'
import { FormField } from '@/components/form/form-field'
import { SelectField } from '@/components/form/select-field'
import { TextareaField } from '@/components/form/textarea-field'
import { Badge } from '@/components/ui/badge'
import type { FieldErrors } from '@/features/jobs/form-errors'
import { WORK_MODE_LABELS } from '@/features/jobs/format'
import { WORK_MODE_OPTIONS } from '@/features/searches/format'
import { profileFieldErrors } from '../../form-errors'
import { formatPeriod, parseLines, sortExperiences, textOrNull } from '../../format'
import { LocationField } from '../location-field'
import { MonthField } from '../month-field'
import { EmptySection, SectionCard, SectionItem } from '../section-card'
import { SectionDialog, useSaveSection } from '../section-dialog'
import { SkillPicker } from '../skill-picker'

type Editing = Experience | 'new' | null

/** Jobs the user had, with achievements and technologies: the core of every resume. */
export function ExperienceSection({ profile }: { profile: Profile }) {
  const [editing, setEditing] = useState<Editing>(null)
  const experiences = sortExperiences(profile.experiences)

  return (
    <SectionCard
      title="Experiência"
      onAdd={() => setEditing('new')}
      addLabel="Adicionar experiência"
    >
      {experiences.length === 0 ? (
        <EmptySection
          text="A parte mais importante do currículo. Para cada empresa, conte o que você fez e quais resultados trouxe."
          actionLabel="Adicionar experiência"
          onAction={() => setEditing('new')}
        />
      ) : (
        <ul className="grid gap-4">
          {experiences.map((experience) => (
            <SectionItem
              key={experience.id}
              editLabel={`Editar ${experience.title} em ${experience.company}`}
              onEdit={() => setEditing(experience)}
            >
              <ExperienceView experience={experience} />
            </SectionItem>
          ))}
        </ul>
      )}
      <ExperienceDialog
        editing={editing}
        onClose={() => setEditing(null)}
        experiences={profile.experiences}
        profileSkills={profile.skills.map((entry) => entry.skill)}
      />
    </SectionCard>
  )
}

function ExperienceView({ experience }: { experience: Experience }) {
  const details = [
    experience.location,
    experience.workMode && WORK_MODE_LABELS[experience.workMode],
  ]
    .filter(Boolean)
    .join(' · ')
  return (
    <>
      <div>
        <h3 className="font-medium">{experience.title}</h3>
        <p className="text-sm">{experience.company}</p>
        <p className="text-muted-foreground text-sm">
          {formatPeriod(experience.startDate, experience.endDate, { current: true })}
        </p>
        {details ? <p className="text-muted-foreground text-sm">{details}</p> : null}
      </div>
      {experience.description ? (
        <p className="whitespace-pre-line text-pretty text-sm">{experience.description}</p>
      ) : null}
      {experience.highlights.length > 0 ? (
        <ul className="grid list-disc gap-1 pl-5 text-sm marker:text-muted-foreground">
          {experience.highlights.map((highlight) => (
            <li key={highlight} className="text-pretty">
              {highlight}
            </li>
          ))}
        </ul>
      ) : null}
      {experience.skills.length > 0 ? (
        <ul className="flex flex-wrap gap-1.5 pt-1" aria-label="Tecnologias">
          {experience.skills.map((skill) => (
            <li key={skill}>
              <Badge variant="secondary">{skillName(skill)}</Badge>
            </li>
          ))}
        </ul>
      ) : null}
    </>
  )
}

function ExperienceDialog({
  editing,
  onClose,
  experiences,
  profileSkills,
}: {
  editing: Editing
  onClose: () => void
  experiences: Experience[]
  profileSkills: SkillSlug[]
}) {
  const current = editing === 'new' ? null : editing
  return (
    <ExperienceForm
      // A fresh form for each item (the fields read their initial values once).
      key={current?.id ?? (editing ? 'new' : 'closed')}
      open={editing !== null}
      onClose={onClose}
      current={current}
      experiences={experiences}
      profileSkills={profileSkills}
    />
  )
}

function ExperienceForm({
  open,
  onClose,
  current,
  experiences,
  profileSkills,
}: {
  open: boolean
  onClose: () => void
  current: Experience | null
  experiences: Experience[]
  profileSkills: SkillSlug[]
}) {
  const { save, pending, error } = useSaveSection()
  const [errors, setErrors] = useState<FieldErrors>({})
  const [skills, setSkills] = useState<SkillSlug[]>(current?.skills ?? [])
  const [isCurrent, setIsCurrent] = useState(current ? current.endDate === null : false)

  const saveList = (list: Experience[]) => save({ experiences: sortExperiences(list) })

  async function submit(data: FormData) {
    const parsed = experienceSchema.safeParse({
      id: current?.id ?? crypto.randomUUID(),
      title: String(data.get('title') ?? ''),
      company: String(data.get('company') ?? ''),
      location: textOrNull(data.get('location')),
      workMode: (textOrNull(data.get('workMode')) as WorkMode | null) ?? null,
      startDate: String(data.get('startDate') ?? ''),
      endDate: isCurrent ? null : String(data.get('endDate') ?? ''),
      description: textOrNull(data.get('description')),
      highlights: parseLines(String(data.get('highlights') ?? '')),
      skills,
    })
    if (!parsed.success) {
      setErrors(profileFieldErrors(parsed.error))
      return false
    }
    setErrors({})
    const others = experiences.filter((entry) => entry.id !== parsed.data.id)
    return saveList([...others, parsed.data])
  }

  return (
    <SectionDialog
      open={open}
      onOpenChange={(next) => !next && onClose()}
      title={current ? 'Editar experiência' : 'Adicionar experiência'}
      onSubmit={submit}
      pending={pending}
      error={error}
      onDelete={
        current ? () => saveList(experiences.filter((entry) => entry.id !== current.id)) : undefined
      }
      deleteLabel="Excluir experiência"
      wide
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          name="title"
          label="Cargo"
          placeholder="Ex.: Engenheiro de Software Sênior"
          defaultValue={current?.title ?? ''}
          errors={errors.title}
          markRequired
        />
        <FormField
          name="company"
          label="Empresa"
          defaultValue={current?.company ?? ''}
          errors={errors.company}
          markRequired
        />
        <LocationField
          name="location"
          label="Local"
          defaultValue={current?.location}
          errors={errors.location}
        />
        <SelectField
          name="workMode"
          label="Modalidade"
          placeholder="Não informar"
          options={WORK_MODE_OPTIONS.map((value) => ({ value, label: WORK_MODE_LABELS[value] }))}
          defaultValue={current?.workMode ?? ''}
        />
        <MonthField
          name="startDate"
          label="Início"
          defaultValue={current?.startDate}
          errors={errors.startDate}
          markRequired
        />
        <MonthField
          name="endDate"
          label="Fim"
          defaultValue={current?.endDate}
          errors={isCurrent ? undefined : errors.endDate}
          disabled={isCurrent}
        />
      </div>
      <label className="-mt-2 flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={isCurrent}
          onChange={(event) => setIsCurrent(event.target.checked)}
          className="size-4 accent-primary"
        />
        Trabalho aqui atualmente
      </label>
      <TextareaField
        name="description"
        label="Descrição"
        rows={3}
        placeholder="O contexto: o produto, o time, o que a empresa faz."
        defaultValue={current?.description ?? ''}
        errors={errors.description}
      />
      <TextareaField
        name="highlights"
        label="Conquistas e responsabilidades"
        rows={6}
        placeholder={
          'Uma por linha. Ex.:\nReduzi o tempo de resposta da API de pagamentos em 40%\nLiderei a migração do monólito para microsserviços'
        }
        hint="Uma por linha (até 20). Viram os tópicos do currículo: prefira resultados, com números quando houver."
        defaultValue={current?.highlights.join('\n') ?? ''}
        errors={errors.highlights}
      />
      <SkillPicker
        label="Tecnologias usadas"
        hint="O currículo só destaca uma tecnologia nesta experiência se ela estiver aqui."
        value={skills}
        onChange={setSkills}
        suggestions={profileSkills}
      />
    </SectionDialog>
  )
}
