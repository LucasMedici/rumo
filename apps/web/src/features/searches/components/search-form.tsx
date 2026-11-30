'use client'

import {
  type CreateSearchInput,
  companyBoardIds,
  companyBoards,
  createSearchSchema,
  githubJobRepos,
  type Search,
  searchLocations,
  sourceKeys,
} from '@rumo/contracts'
import { useState } from 'react'
import type { z } from 'zod'
import { CheckChips } from '@/components/form/check-chips'
import { FormField } from '@/components/form/form-field'
import { FormMessage } from '@/components/form/form-message'
import { TextareaField } from '@/components/form/textarea-field'
import { Button } from '@/components/ui/button'
import { ApiError } from '@/lib/api-client'
import { SENIORITY_LABELS, WORK_MODE_LABELS } from '../../jobs/format'
import {
  COMPANY_GROUP_LABELS,
  GITHUB_REPO_LABELS,
  LOCATION_HINTS,
  LOCATION_LABELS,
  parseList,
  SENIORITY_OPTIONS,
  SOURCE_DESCRIPTIONS,
  SOURCE_LABELS,
  WORK_MODE_OPTIONS,
} from '../format'

type FieldErrors = Record<string, string[] | undefined>

type Props = {
  /** Present when editing. */
  search?: Search
  submitLabel: string
  onSubmit: (input: CreateSearchInput) => Promise<unknown>
  onCancel: () => void
}

export function SearchForm({ search, submitLabel, onSubmit, onCancel }: Props) {
  const [errors, setErrors] = useState<FieldErrors>({})
  const [formError, setFormError] = useState<string>()
  const [pending, setPending] = useState(false)
  const [sources, setSources] = useState<Set<string>>(
    new Set(search?.sources.map((source) => source.key) ?? sourceKeys),
  )
  const criteria = search?.criteria
  const chosenBoards =
    search?.sources.find((source) => source.key === 'company-boards')?.options.boards ??
    companyBoardIds
  const githubRepos =
    search?.sources.find((source) => source.key === 'github-issues')?.options.repos ??
    githubJobRepos

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFormError(undefined)

    const parsed = createSearchSchema.safeParse(readForm(new FormData(event.currentTarget)))
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error))
      return
    }

    setErrors({})
    setPending(true)
    try {
      await onSubmit(parsed.data)
    } catch (error) {
      setFormError(
        error instanceof ApiError && error.code === 'VALIDATION_ERROR'
          ? 'Confira os campos da busca.'
          : 'Não foi possível salvar a busca agora. Tente novamente.',
      )
      setPending(false)
    }
  }

  const toggleSource = (key: string, checked: boolean) =>
    setSources((current) => {
      const next = new Set(current)
      if (checked) next.add(key)
      else next.delete(key)
      return next
    })

  return (
    <form onSubmit={handleSubmit} className="grid gap-5" noValidate>
      <FormMessage error={formError} />

      <FormField
        name="name"
        label="Nome da busca"
        markRequired
        placeholder="Ex.: Backend Node.js · Pleno/Sênior · Brasil"
        defaultValue={search?.name}
        errors={errors.name}
      />

      <TextareaField
        name="includeTerms"
        label="O cargo contém algum destes termos"
        rows={2}
        placeholder="Ex.: node, node.js, typescript, nestjs"
        hint="Separe por vírgula. Acentos, maiúsculas e “(a)” não importam; “back end”, “back-end” e “backend” são o mesmo termo. Vazio = qualquer cargo."
        defaultValue={criteria?.includeTerms.join(', ')}
        errors={errors.includeTerms}
      />

      <TextareaField
        name="excludeTerms"
        label="E não contém nenhum destes"
        rows={2}
        placeholder="Ex.: estágio, júnior, frontend, qa"
        defaultValue={criteria?.excludeTerms.join(', ')}
        errors={errors.excludeTerms}
      />

      <CheckChips
        name="seniorities"
        legend="Senioridade"
        options={SENIORITY_OPTIONS.map((value) => ({ value, label: SENIORITY_LABELS[value] }))}
        defaultValue={criteria?.seniorities}
        hint="Nenhuma marcada = qualquer uma. Vagas que não dizem o nível sempre entram."
      />

      <CheckChips
        name="locations"
        legend="Onde"
        options={searchLocations.map((value) => ({
          value,
          label: LOCATION_LABELS[value],
          hint: LOCATION_HINTS[value],
        }))}
        defaultValue={criteria?.locations}
        hint="Brasil = presencial, híbrido ou remoto no país. Remoto internacional = no exterior, aceitando quem mora aqui."
      />

      <CheckChips
        name="workModes"
        legend="Modalidade"
        options={WORK_MODE_OPTIONS.map((value) => ({ value, label: WORK_MODE_LABELS[value] }))}
        defaultValue={criteria?.workModes}
      />

      <fieldset className="grid gap-2">
        <legend className="mb-2 font-medium text-sm leading-none">Buscar em</legend>
        {sourceKeys.map((key) => (
          <div key={key} className="rounded-lg border p-3 has-[:checked]:border-primary/60">
            <label className="flex cursor-pointer items-start gap-3">
              <input
                type="checkbox"
                name="sources"
                value={key}
                checked={sources.has(key)}
                onChange={(event) => toggleSource(key, event.target.checked)}
                className="mt-0.5 size-4 accent-primary"
              />
              <span className="grid gap-0.5">
                <span className="font-medium text-sm">{SOURCE_LABELS[key]}</span>
                <span className="text-muted-foreground text-xs">{SOURCE_DESCRIPTIONS[key]}</span>
              </span>
            </label>
            {key === 'company-boards' && sources.has(key) ? (
              <div className="mt-3 grid gap-4 pl-7">
                {Object.entries(COMPANY_GROUP_LABELS).map(([group, label], index, groups) => (
                  <CheckChips
                    key={group}
                    name="companyBoards"
                    legend={label}
                    options={companyBoards
                      .filter((board) => board.group === group)
                      .map((board) => ({ value: board.id, label: board.name }))}
                    defaultValue={chosenBoards}
                    errors={index === groups.length - 1 ? errors.companyBoards : undefined}
                  />
                ))}
              </div>
            ) : null}
            {key === 'github-issues' && sources.has(key) ? (
              <div className="mt-3 pl-7">
                <CheckChips
                  name="githubRepos"
                  legend="Repositórios"
                  options={githubJobRepos.map((value) => ({
                    value,
                    label: GITHUB_REPO_LABELS[value] ?? value,
                    hint: value,
                  }))}
                  defaultValue={githubRepos}
                  errors={errors.githubRepos}
                />
              </div>
            ) : null}
          </div>
        ))}
        {errors.sources ? <p className="text-destructive text-sm">{errors.sources[0]}</p> : null}
      </fieldset>

      <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? 'Salvando…' : submitLabel}
        </Button>
      </div>
    </form>
  )
}

function readForm(data: FormData) {
  const text = (key: string) => String(data.get(key) ?? '')
  const all = (key: string) => data.getAll(key).map(String)
  // Plain values: the shared schema validates (and types) them.
  const optionsFor: Record<string, () => object> = {
    'github-issues': () => ({ repos: all('githubRepos') }),
    'company-boards': () => ({ boards: all('companyBoards') }),
  }
  const sources = all('sources').map((key) => ({ key, options: optionsFor[key]?.() ?? {} }))
  return {
    name: text('name').trim(),
    criteria: {
      includeTerms: parseList(text('includeTerms')),
      excludeTerms: parseList(text('excludeTerms')),
      seniorities: all('seniorities'),
      locations: all('locations'),
      workModes: all('workModes'),
    },
    sources,
  }
}

/** pt-BR messages for what can go wrong in this form (the shared schema speaks English). */
const MESSAGES: Record<string, string> = {
  name: 'Dê um nome com pelo menos 2 caracteres.',
  includeTerms: 'Use até 40 termos, cada um com até 60 caracteres.',
  excludeTerms: 'Use até 80 termos, cada um com até 60 caracteres.',
  githubRepos: 'Escolha pelo menos um repositório.',
  companyBoards: 'Escolha pelo menos uma empresa.',
  sources: 'Escolha pelo menos uma fonte.',
}

/** Schema path → form field ("sources.1.options.boards" → "companyBoards"). */
function fieldOf(path: string[]): string {
  if (path[0] === 'criteria') return path[1] ?? 'form'
  if (path[0] === 'sources' && path.includes('repos')) return 'githubRepos'
  if (path[0] === 'sources' && path.includes('boards')) return 'companyBoards'
  return path[0] ?? 'form'
}

function fieldErrors(error: z.ZodError): FieldErrors {
  const errors: FieldErrors = {}
  for (const issue of error.issues) {
    const field = fieldOf(issue.path.map(String))
    errors[field] ??= [MESSAGES[field] ?? 'Valor inválido.']
  }
  return errors
}
