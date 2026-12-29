'use client'

import {
  displayUrl,
  type Profile,
  type Project,
  projectSchema,
  type SkillSlug,
  skillName,
} from '@rumo/contracts'
import { ExternalLink } from 'lucide-react'
import { useState } from 'react'
import { FormField } from '@/components/form/form-field'
import { TextareaField } from '@/components/form/textarea-field'
import { Badge } from '@/components/ui/badge'
import type { FieldErrors } from '@/features/jobs/form-errors'
import { profileFieldErrors } from '../../form-errors'
import { textOrNull } from '../../format'
import { EmptySection, SectionCard, SectionItem } from '../section-card'
import { SectionDialog, useSaveSection } from '../section-dialog'
import { SkillPicker } from '../skill-picker'

type Editing = Project | 'new' | null

export function ProjectsSection({ profile }: { profile: Profile }) {
  const [editing, setEditing] = useState<Editing>(null)
  const current = editing === 'new' ? null : editing

  return (
    <SectionCard title="Projetos" onAdd={() => setEditing('new')} addLabel="Adicionar projeto">
      {profile.projects.length === 0 ? (
        <EmptySection
          text="Projetos pessoais, open source, freelas. Ajudam quando a vaga pede algo que suas experiências não mostram."
          actionLabel="Adicionar projeto"
          onAction={() => setEditing('new')}
        />
      ) : (
        <ul className="grid gap-4">
          {profile.projects.map((item) => (
            <SectionItem
              key={item.id}
              editLabel={`Editar ${item.name}`}
              onEdit={() => setEditing(item)}
            >
              <h3 className="font-medium">{item.name}</h3>
              {item.url ? (
                <a
                  href={item.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex w-fit items-center gap-1 text-ring text-sm hover:underline"
                >
                  {displayUrl(item.url)}
                  <ExternalLink className="size-3.5" aria-hidden="true" />
                </a>
              ) : null}
              {item.description ? (
                <p className="whitespace-pre-line text-pretty text-sm">{item.description}</p>
              ) : null}
              {item.skills.length > 0 ? (
                <ul className="flex flex-wrap gap-1.5 pt-1" aria-label="Tecnologias">
                  {item.skills.map((skill) => (
                    <li key={skill}>
                      <Badge variant="secondary">{skillName(skill)}</Badge>
                    </li>
                  ))}
                </ul>
              ) : null}
            </SectionItem>
          ))}
        </ul>
      )}
      <ProjectForm
        key={current?.id ?? (editing ? 'new' : 'closed')}
        open={editing !== null}
        onClose={() => setEditing(null)}
        current={current}
        items={profile.projects}
        profileSkills={profile.skills.map((entry) => entry.skill)}
      />
    </SectionCard>
  )
}

function ProjectForm({
  open,
  onClose,
  current,
  items,
  profileSkills,
}: {
  open: boolean
  onClose: () => void
  current: Project | null
  items: Project[]
  profileSkills: SkillSlug[]
}) {
  const { save, pending, error } = useSaveSection()
  const [errors, setErrors] = useState<FieldErrors>({})
  const [skills, setSkills] = useState<SkillSlug[]>(current?.skills ?? [])

  async function submit(data: FormData) {
    const parsed = projectSchema.safeParse({
      id: current?.id ?? crypto.randomUUID(),
      name: String(data.get('name') ?? ''),
      description: textOrNull(data.get('description')),
      url: textOrNull(data.get('url')),
      skills,
    })
    if (!parsed.success) {
      setErrors(profileFieldErrors(parsed.error))
      return false
    }
    setErrors({})
    // A new project goes to the top; an edited one keeps its place.
    const list = current
      ? items.map((entry) => (entry.id === current.id ? parsed.data : entry))
      : [parsed.data, ...items]
    return save({ projects: list })
  }

  return (
    <SectionDialog
      open={open}
      onOpenChange={(next) => !next && onClose()}
      title={current ? 'Editar projeto' : 'Adicionar projeto'}
      onSubmit={submit}
      pending={pending}
      error={error}
      onDelete={
        current
          ? () => save({ projects: items.filter((entry) => entry.id !== current.id) })
          : undefined
      }
      deleteLabel="Excluir projeto"
      wide
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          name="name"
          label="Nome"
          defaultValue={current?.name ?? ''}
          errors={errors.name}
          markRequired
        />
        <FormField
          name="url"
          label="Link"
          type="url"
          placeholder="https://"
          defaultValue={current?.url ?? ''}
          errors={errors.url}
        />
      </div>
      <TextareaField
        name="description"
        label="Descrição"
        rows={4}
        placeholder="O que é, o que você fez e o resultado."
        defaultValue={current?.description ?? ''}
        errors={errors.description}
      />
      <SkillPicker
        label="Tecnologias usadas"
        value={skills}
        onChange={setSkills}
        suggestions={profileSkills}
      />
    </SectionDialog>
  )
}
