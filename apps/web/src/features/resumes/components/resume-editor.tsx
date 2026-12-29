'use client'

import {
  languageLevels,
  type ResumeLanguage,
  skillName,
  type UpdateResumeInput,
  workModes,
} from '@rumo/contracts'
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Plus, Trash2, X } from 'lucide-react'
import { type ComponentProps, type ReactNode, useId, useRef, useState } from 'react'
import { ConfirmDelete } from '@/components/confirm-delete'
import { FormField } from '@/components/form/form-field'
import { FormMessage } from '@/components/form/form-message'
import { SelectField } from '@/components/form/select-field'
import { TextareaField } from '@/components/form/textarea-field'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { WORK_MODE_LABELS } from '@/features/jobs/format'
import { LANGUAGE_LEVEL_LABELS } from '@/features/profile/format'
import { searchSkills } from '@/features/profile/skill-search'
import { RESUME_LANGUAGE_LABELS } from '../format'
import {
  type DraftErrors,
  type DraftExperience,
  hasSkill,
  move,
  newItem,
  newLine,
  parseDraft,
  type ResumeDraft,
  skillFromText,
  withoutBlankLines,
} from '../resume-draft'

type Props = {
  draft: ResumeDraft
  language: ResumeLanguage
  /** Differs from what is saved. */
  changed: boolean
  finalized: boolean
  pending: boolean
  error?: string | undefined
  onChange: (change: (draft: ResumeDraft) => ResumeDraft) => void
  onSave: (input: UpdateResumeInput) => void
  onCancel: () => void
}

type ListName = 'experiences' | 'projects' | 'education' | 'certifications' | 'languages'

/** The resume as a form, in the order of the document. Changes only this resume. */
export function ResumeEditor({
  draft,
  language,
  changed,
  finalized,
  pending,
  error,
  onChange,
  onSave,
  onCancel,
}: Props) {
  const form = useRef<HTMLFormElement>(null)
  const [errors, setErrors] = useState<DraftErrors>({})

  const set = (fields: Partial<ResumeDraft>) => onChange((current) => ({ ...current, ...fields }))
  /** Errors are kept by position: any change to a list makes them point at the wrong item. */
  const setList = <Name extends ListName>(name: Name, items: ResumeDraft[Name]) => {
    if (
      items.length !== draft[name].length ||
      items.some((item, i) => item.key !== draft[name][i]?.key)
    )
      setErrors({})
    onChange((current) => ({ ...current, [name]: items }))
  }
  /** Props shared by the controls of every item of a list. */
  const list = <Name extends ListName>(name: Name) => {
    const items = draft[name] as ResumeDraft[Name][number][]
    return {
      items,
      add: () => setList(name, [...items, newItem[name]()] as ResumeDraft[Name]),
      clear: () => setList(name, [] as unknown as ResumeDraft[Name]),
      controls: (index: number) => ({
        first: index === 0,
        last: index === items.length - 1,
        onMove: (step: -1 | 1) => setList(name, move(items, index, step) as ResumeDraft[Name]),
        onRemove: () => setList(name, items.filter((_, i) => i !== index) as ResumeDraft[Name]),
      }),
      edit: (index: number, fields: Partial<ResumeDraft[Name][number]>) =>
        setList(
          name,
          items.map((item, i) =>
            i === index ? { ...item, ...fields } : item,
          ) as ResumeDraft[Name],
        ),
    }
  }
  const experiences = list('experiences')
  const projects = list('projects')
  const education = list('education')
  const certifications = list('certifications')
  const languages = list('languages')

  function save() {
    const clean = withoutBlankLines(draft)
    onChange(() => clean)
    const { input, errors: found } = parseDraft(clean)
    setErrors(found ?? {})
    if (input) return onSave(input)
    // After the messages are on screen.
    requestAnimationFrame(() =>
      form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(),
    )
  }

  /** A text field of the draft; blank is saved as "not informed". */
  const text = (name: string, value: string | null, change: (value: string) => void) => ({
    name,
    value: value ?? '',
    onChange: (event: { target: { value: string } }) => change(event.target.value),
    errors: errors[name],
  })
  const contact = (name: keyof ResumeDraft['contact']) =>
    text(`contact.${name}`, draft.contact[name], (value) =>
      set({ contact: { ...draft.contact, [name]: value.trim() ? value : null } }),
    )

  return (
    <form
      ref={form}
      noValidate
      aria-label="Editar currículo"
      className="grid grid-cols-1 gap-8 rounded-xl border bg-card p-4 sm:p-8"
      onSubmit={(event) => {
        event.preventDefault()
        save()
      }}
    >
      <p className="text-pretty text-muted-foreground text-sm">
        O que você mudar vale só para este currículo, o seu Perfil continua igual. Escreva em{' '}
        {RESUME_LANGUAGE_LABELS[language].toLowerCase()}, o idioma dele.
        {finalized ? ' Ao salvar, ele volta a ser rascunho até você finalizar de novo.' : null}
      </p>

      <EditorSection title="Dados principais">
        <FormField
          label="Nome completo"
          markRequired
          {...text('fullName', draft.fullName, (fullName) => set({ fullName }))}
        />
        <FormField
          label="Título profissional"
          {...text('headline', draft.headline, (headline) => set({ headline }))}
        />
        <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2">
          <FormField
            label="Onde você mora"
            {...text('location', draft.location, (location) => set({ location }))}
          />
          <FormField label="Telefone" type="tel" {...contact('phone')} />
          <FormField label="E-mail" type="email" {...contact('email')} />
          <FormField
            label="LinkedIn"
            type="url"
            placeholder="https://"
            {...contact('linkedinUrl')}
          />
          <FormField label="GitHub" type="url" placeholder="https://" {...contact('githubUrl')} />
          <FormField
            label="Site ou portfólio"
            type="url"
            placeholder="https://"
            {...contact('websiteUrl')}
          />
        </div>
      </EditorSection>

      <EditorSection title="Resumo">
        <TextareaField
          label="Texto do resumo"
          hint="Em branco, a seção não aparece."
          rows={5}
          {...text('summary', draft.summary, (summary) => set({ summary }))}
        />
      </EditorSection>

      <EditorSection
        title="Experiência"
        addLabel="Adicionar experiência"
        onAdd={experiences.add}
        onClear={experiences.items.length > 0 ? experiences.clear : undefined}
        error={errors.experiences}
      >
        {experiences.items.map((item, index) => (
          <Item
            key={item.key}
            name={[item.title, item.company].filter(Boolean).join(' · ') || 'Nova experiência'}
            {...experiences.controls(index)}
          >
            <ExperienceFields
              path={`experiences.${index}`}
              item={item}
              errors={errors}
              text={text}
              onEdit={(fields) => {
                // Same reason as in setList: the topics' errors are kept by position.
                if (fields.highlights && fields.highlights.length !== item.highlights.length)
                  setErrors({})
                experiences.edit(index, fields)
              }}
            />
          </Item>
        ))}
      </EditorSection>

      <EditorSection
        title="Competências"
        onClear={draft.skills.length > 0 ? () => set({ skills: [] }) : undefined}
      >
        <SkillsField
          skills={draft.skills}
          errors={
            errors.skills ?? Object.entries(errors).find(([key]) => key.startsWith('skills.'))?.[1]
          }
          onChange={(skills) => set({ skills })}
        />
      </EditorSection>

      <EditorSection
        title="Projetos"
        addLabel="Adicionar projeto"
        onAdd={projects.add}
        onClear={projects.items.length > 0 ? projects.clear : undefined}
        error={errors.projects}
      >
        {projects.items.map((item, index) => (
          <Item key={item.key} name={item.name || 'Novo projeto'} {...projects.controls(index)}>
            <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2">
              <FormField
                label="Nome"
                markRequired
                {...text(`projects.${index}.name`, item.name, (name) =>
                  projects.edit(index, { name }),
                )}
              />
              <FormField
                label="Link"
                type="url"
                placeholder="https://"
                {...text(`projects.${index}.url`, item.url, (url) =>
                  projects.edit(index, { url: url.trim() ? url : null }),
                )}
              />
            </div>
            <TextareaField
              label="Descrição"
              rows={3}
              {...text(`projects.${index}.description`, item.description, (description) =>
                projects.edit(index, { description }),
              )}
            />
          </Item>
        ))}
      </EditorSection>

      <EditorSection
        title="Formação"
        addLabel="Adicionar formação"
        onAdd={education.add}
        onClear={education.items.length > 0 ? education.clear : undefined}
        error={errors.education}
      >
        {education.items.map((item, index) => (
          <Item
            key={item.key}
            name={item.institution || 'Nova formação'}
            {...education.controls(index)}
          >
            <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2">
              <FormField
                label="Instituição"
                markRequired
                {...text(`education.${index}.institution`, item.institution, (institution) =>
                  education.edit(index, { institution }),
                )}
              />
              <FormField
                label="Grau"
                placeholder="Ex.: Bacharelado"
                {...text(`education.${index}.degree`, item.degree, (degree) =>
                  education.edit(index, { degree }),
                )}
              />
              <FormField
                label="Curso"
                {...text(`education.${index}.field`, item.field, (value) =>
                  education.edit(index, { field: value }),
                )}
              />
              <div className="grid grid-cols-2 gap-4">
                <MonthInput
                  label="Início"
                  {...text(`education.${index}.startDate`, item.startDate, (startDate) =>
                    education.edit(index, { startDate: startDate || null }),
                  )}
                />
                <MonthInput
                  label="Fim"
                  {...text(`education.${index}.endDate`, item.endDate, (endDate) =>
                    education.edit(index, { endDate: endDate || null }),
                  )}
                />
              </div>
            </div>
          </Item>
        ))}
      </EditorSection>

      <EditorSection
        title="Certificações"
        addLabel="Adicionar certificação"
        onAdd={certifications.add}
        onClear={certifications.items.length > 0 ? certifications.clear : undefined}
        error={errors.certifications}
      >
        {certifications.items.map((item, index) => (
          <Item
            key={item.key}
            name={item.name || 'Nova certificação'}
            {...certifications.controls(index)}
          >
            <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-3">
              <FormField
                label="Nome"
                markRequired
                {...text(`certifications.${index}.name`, item.name, (name) =>
                  certifications.edit(index, { name }),
                )}
              />
              <FormField
                label="Quem emitiu"
                {...text(`certifications.${index}.issuer`, item.issuer, (issuer) =>
                  certifications.edit(index, { issuer }),
                )}
              />
              <MonthInput
                label="Emissão"
                {...text(`certifications.${index}.issuedAt`, item.issuedAt, (issuedAt) =>
                  certifications.edit(index, { issuedAt: issuedAt || null }),
                )}
              />
            </div>
          </Item>
        ))}
      </EditorSection>

      <EditorSection
        title="Idiomas"
        addLabel="Adicionar idioma"
        onAdd={languages.add}
        onClear={languages.items.length > 0 ? languages.clear : undefined}
        error={errors.languages}
      >
        {languages.items.map((item, index) => (
          <Item key={item.key} name={item.language || 'Novo idioma'} {...languages.controls(index)}>
            <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2">
              <FormField
                label="Idioma"
                markRequired
                {...text(`languages.${index}.language`, item.language, (value) =>
                  languages.edit(index, { language: value }),
                )}
              />
              <SelectField
                name={`languages.${index}.level`}
                label="Nível"
                options={languageLevels.map((value) => ({
                  value,
                  label: LANGUAGE_LEVEL_LABELS[value],
                }))}
                value={item.level}
                onChange={(event) =>
                  languages.edit(index, { level: event.target.value as typeof item.level })
                }
              />
            </div>
          </Item>
        ))}
      </EditorSection>

      <div className="sticky bottom-0 -mx-4 -mb-4 grid gap-3 rounded-b-xl border-t bg-card p-4 sm:-mx-8 sm:-mb-8 sm:px-8">
        <FormMessage
          error={
            Object.keys(errors).length > 0
              ? 'Não salvou: confira os campos marcados em vermelho.'
              : error
          }
        />
        <div className="flex flex-wrap items-center justify-end gap-2">
          {changed ? (
            <ConfirmDelete
              label="Descartar alterações"
              title="Descartar o que você mudou?"
              description="O currículo volta a ficar como estava salvo. O que você escreveu agora se perde."
              confirmLabel="Descartar"
              pendingLabel="Descartando…"
              pending={pending}
              onConfirm={async () => {
                onCancel()
                return true
              }}
            />
          ) : (
            <Button type="button" variant="outline" onClick={onCancel}>
              Cancelar
            </Button>
          )}
          <Button type="submit" disabled={pending || !changed}>
            {pending ? 'Salvando…' : 'Salvar'}
          </Button>
        </div>
      </div>
    </form>
  )
}

function EditorSection({
  title,
  addLabel,
  onAdd,
  onClear,
  error,
  children,
}: {
  title: string
  addLabel?: string
  onAdd?: () => void
  /** Takes the whole section out of the resume. */
  onClear?: (() => void) | undefined
  error?: string[] | undefined
  children: ReactNode
}) {
  const id = useId()
  return (
    <section aria-labelledby={id} className="grid grid-cols-1 gap-4">
      <div className="flex min-h-9 items-center justify-between gap-3 border-b pb-1.5">
        <h2 id={id} className="font-medium">
          {title}
        </h2>
        {onClear ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-label={`Tirar a seção ${title}`}
            onClick={onClear}
          >
            Tirar seção
          </Button>
        ) : null}
      </div>
      {children}
      {error ? <p className="text-destructive text-sm">{error[0]}</p> : null}
      {onAdd ? (
        <Button type="button" variant="outline" size="sm" className="w-fit" onClick={onAdd}>
          <Plus aria-hidden="true" />
          {addLabel}
        </Button>
      ) : null}
    </section>
  )
}

type OrderProps = {
  first: boolean
  last: boolean
  onMove: (step: -1 | 1) => void
  onRemove: () => void
}

/** Up, down and remove; `name` tells screen readers which item each button is about. */
function OrderButtons({ name, first, last, onMove, onRemove }: OrderProps & { name: string }) {
  return (
    <div className="flex shrink-0">
      <IconButton label={`Subir ${name}`} disabled={first} onClick={() => onMove(-1)}>
        <ArrowUp aria-hidden="true" />
      </IconButton>
      <IconButton label={`Descer ${name}`} disabled={last} onClick={() => onMove(1)}>
        <ArrowDown aria-hidden="true" />
      </IconButton>
      <IconButton label={`Tirar ${name}`} onClick={onRemove}>
        <Trash2 aria-hidden="true" />
      </IconButton>
    </div>
  )
}

function IconButton({ label, ...props }: ComponentProps<typeof Button> & { label: string }) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-sm"
      className="text-muted-foreground"
      aria-label={label}
      title={label}
      {...props}
    />
  )
}

function Item({ name, children, ...order }: OrderProps & { name: string; children: ReactNode }) {
  return (
    <fieldset className="grid min-w-0 grid-cols-1 gap-4 rounded-lg border p-4">
      <legend className="sr-only">{name}</legend>
      <div className="flex items-center justify-between gap-3">
        <p className="min-w-0 truncate font-medium text-sm" aria-hidden="true">
          {name}
        </p>
        <OrderButtons name={name} {...order} />
      </div>
      {children}
    </fieldset>
  )
}

function MonthInput(props: Omit<ComponentProps<typeof FormField>, 'type'>) {
  // Browsers without a month picker show a text box: the placeholder says the format.
  return <FormField type="month" placeholder="AAAA-MM" {...props} />
}

type TextProps = (
  name: string,
  value: string | null,
  change: (value: string) => void,
) => Pick<ComponentProps<typeof FormField>, 'name' | 'errors'> & {
  value: string
  onChange: (event: { target: { value: string } }) => void
}

function ExperienceFields({
  path,
  item,
  errors,
  text,
  onEdit,
}: {
  path: string
  item: DraftExperience
  errors: DraftErrors
  text: TextProps
  onEdit: (fields: Partial<DraftExperience>) => void
}) {
  const { highlights } = item
  return (
    <>
      <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2">
        <FormField
          label="Cargo"
          markRequired
          {...text(`${path}.title`, item.title, (title) => onEdit({ title }))}
        />
        <FormField
          label="Empresa"
          markRequired
          {...text(`${path}.company`, item.company, (company) => onEdit({ company }))}
        />
        <MonthInput
          label="Início"
          markRequired
          {...text(`${path}.startDate`, item.startDate, (startDate) => onEdit({ startDate }))}
        />
        <MonthInput
          label="Fim"
          hint="Em branco: é o seu trabalho atual."
          {...text(`${path}.endDate`, item.endDate, (endDate) =>
            onEdit({ endDate: endDate || null }),
          )}
        />
        <FormField
          label="Local"
          {...text(`${path}.location`, item.location, (location) => onEdit({ location }))}
        />
        <SelectField
          name={`${path}.workMode`}
          label="Modelo de trabalho"
          hint="Só “Remoto” aparece no currículo, quando o local está em branco."
          placeholder="Não informado"
          options={workModes.map((value) => ({ value, label: WORK_MODE_LABELS[value] }))}
          value={item.workMode ?? ''}
          onChange={(event) =>
            onEdit({ workMode: (event.target.value || null) as DraftExperience['workMode'] })
          }
        />
      </div>
      <div className="grid grid-cols-1 gap-3">
        <h3 className="font-medium text-sm">Tópicos</h3>
        {highlights.map((line, index) => (
          <div
            key={line.key}
            className="grid grid-cols-1 gap-1 sm:grid-cols-[minmax(0,1fr)_auto] sm:gap-2"
          >
            <TextareaField
              label={`Tópico ${index + 1}`}
              rows={2}
              {...text(`${path}.highlights.${index}`, line.text, (value) =>
                onEdit({
                  highlights: highlights.map((entry) =>
                    entry.key === line.key ? { ...entry, text: value } : entry,
                  ),
                }),
              )}
            />
            <div className="justify-self-end sm:pt-5">
              <OrderButtons
                name={`tópico ${index + 1}`}
                first={index === 0}
                last={index === highlights.length - 1}
                onMove={(step) => onEdit({ highlights: move(highlights, index, step) })}
                onRemove={() =>
                  onEdit({ highlights: highlights.filter((entry) => entry.key !== line.key) })
                }
              />
            </div>
          </div>
        ))}
        {errors[`${path}.highlights`] ? (
          <p className="text-destructive text-sm">{errors[`${path}.highlights`]?.[0]}</p>
        ) : null}
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="w-fit"
          onClick={() => onEdit({ highlights: [...highlights, newLine()] })}
        >
          <Plus aria-hidden="true" />
          Adicionar tópico
        </Button>
      </div>
    </>
  )
}

function SkillsField({
  skills,
  errors,
  onChange,
}: {
  skills: string[]
  errors?: string[] | undefined
  onChange: (skills: string[]) => void
}) {
  const [query, setQuery] = useState('')
  const results = searchSkills(query, new Set(skills), 6)
  const add = (skill: string) => {
    if (skill && !hasSkill(skills, skill)) onChange([...skills, skill])
    setQuery('')
  }

  return (
    <div className="grid gap-3">
      {skills.length > 0 ? (
        <ol className="flex flex-wrap gap-2">
          {skills.map((skill, index) => {
            const name = skillName(skill)
            return (
              <li key={skill} className="flex items-center rounded-lg border pl-2.5 text-sm">
                <span className="mr-1">{name}</span>
                <IconButton
                  label={`Mover ${name} para antes`}
                  disabled={index === 0}
                  onClick={() => onChange(move(skills, index, -1))}
                >
                  <ArrowLeft aria-hidden="true" />
                </IconButton>
                <IconButton
                  label={`Mover ${name} para depois`}
                  disabled={index === skills.length - 1}
                  onClick={() => onChange(move(skills, index, 1))}
                >
                  <ArrowRight aria-hidden="true" />
                </IconButton>
                <IconButton
                  label={`Tirar ${name}`}
                  onClick={() => onChange(skills.filter((entry) => entry !== skill))}
                >
                  <X aria-hidden="true" />
                </IconButton>
              </li>
            )
          })}
        </ol>
      ) : null}
      <div className="flex gap-2">
        <Input
          value={query}
          maxLength={60}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== 'Enter') return
            event.preventDefault() // never save the resume from this box
            add(skillFromText(query))
          }}
          placeholder="Escreva uma competência…"
          aria-label="Nova competência"
        />
        <Button
          type="button"
          variant="outline"
          disabled={!query.trim()}
          onClick={() => add(skillFromText(query))}
        >
          <Plus aria-hidden="true" />
          Adicionar
        </Button>
      </div>
      {results.length > 0 ? (
        <ul className="flex flex-wrap gap-2" aria-label="Sugestões">
          {results.map((skill) => (
            <li key={skill.slug}>
              <Button type="button" variant="outline" size="sm" onClick={() => add(skill.slug)}>
                {skill.name}
              </Button>
            </li>
          ))}
        </ul>
      ) : null}
      {errors ? <p className="text-destructive text-sm">{errors[0]}</p> : null}
    </div>
  )
}
