'use client'

import {
  type LanguageLevel,
  languageLevels,
  type Profile,
  type SpokenLanguage,
  updateProfileSchema,
} from '@rumo/contracts'
import { Plus, X } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { LANGUAGE_LEVEL_LABELS } from '../../format'
import { EmptySection, SectionCard } from '../section-card'
import { SectionDialog, useSaveSection } from '../section-dialog'

type Row = { id: string; language: string; level: LanguageLevel }

/** Spoken languages and level: decisive for international jobs. Edited as one list. */
export function LanguagesSection({ profile }: { profile: Profile }) {
  const [editing, setEditing] = useState(false)

  return (
    <SectionCard
      title="Idiomas"
      onEdit={profile.languages.length > 0 ? () => setEditing(true) : undefined}
      editLabel="Editar idiomas"
    >
      {profile.languages.length === 0 ? (
        <EmptySection
          text="Vagas internacionais quase sempre pedem inglês. Informe o seu nível."
          actionLabel="Adicionar idiomas"
          onAction={() => setEditing(true)}
        />
      ) : (
        <ul className="grid gap-2 sm:grid-cols-2">
          {profile.languages.map((item) => (
            <li key={item.id}>
              <p className="font-medium text-sm">{item.language}</p>
              <p className="text-muted-foreground text-sm">{LANGUAGE_LEVEL_LABELS[item.level]}</p>
            </li>
          ))}
        </ul>
      )}
      <LanguagesForm
        key={editing ? 'open' : 'closed'}
        open={editing}
        onClose={() => setEditing(false)}
        languages={profile.languages}
      />
    </SectionCard>
  )
}

const newRow = (): Row => ({ id: crypto.randomUUID(), language: '', level: 'intermediate' })

function LanguagesForm({
  open,
  onClose,
  languages,
}: {
  open: boolean
  onClose: () => void
  languages: SpokenLanguage[]
}) {
  const { save, pending, error, setError } = useSaveSection()
  const [rows, setRows] = useState<Row[]>(languages.length > 0 ? languages : [newRow()])
  const update = (id: string, patch: Partial<Row>) =>
    setRows((current) => current.map((row) => (row.id === id ? { ...row, ...patch } : row)))

  async function submit() {
    const filled = rows
      .map((row) => ({ ...row, language: row.language.trim() }))
      .filter((row) => row.language)
    const parsed = updateProfileSchema.safeParse({ languages: filled })
    if (!parsed.success) {
      setError('Confira a lista: cada idioma uma vez só, com até 50 caracteres, e no máximo 10.')
      return false
    }
    return save(parsed.data)
  }

  return (
    <SectionDialog
      open={open}
      onOpenChange={(next) => !next && onClose()}
      title="Idiomas"
      description="Linhas sem idioma são ignoradas."
      onSubmit={submit}
      pending={pending}
      error={error}
    >
      <ul className="grid gap-2">
        {rows.map((row, index) => (
          <li key={row.id} className="flex items-center gap-2">
            <Input
              value={row.language}
              onChange={(event) => update(row.id, { language: event.target.value })}
              placeholder="Ex.: Inglês"
              aria-label={`Idioma ${index + 1}`}
              maxLength={50}
              className="h-9 flex-1"
            />
            <select
              value={row.level}
              onChange={(event) => update(row.id, { level: event.target.value as LanguageLevel })}
              aria-label={`Nível do idioma ${index + 1}`}
              className="h-9 rounded-lg border border-input bg-transparent px-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30"
            >
              {languageLevels.map((level) => (
                <option key={level} value={level}>
                  {LANGUAGE_LEVEL_LABELS[level]}
                </option>
              ))}
            </select>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={() => setRows((current) => current.filter((entry) => entry.id !== row.id))}
              aria-label={`Remover idioma ${index + 1}`}
            >
              <X aria-hidden="true" />
            </Button>
          </li>
        ))}
      </ul>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="w-fit"
        disabled={rows.length >= 10}
        onClick={() => setRows((current) => [...current, newRow()])}
      >
        <Plus aria-hidden="true" />
        Adicionar idioma
      </Button>
    </SectionDialog>
  )
}
