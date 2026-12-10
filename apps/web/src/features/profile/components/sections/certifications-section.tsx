'use client'

import { type Certification, certificationSchema, type Profile } from '@rumo/contracts'
import { ExternalLink } from 'lucide-react'
import { useState } from 'react'
import { FormField } from '@/components/form/form-field'
import type { FieldErrors } from '@/features/jobs/form-errors'
import { profileFieldErrors } from '../../form-errors'
import { formatYearMonth, textOrNull } from '../../format'
import { MonthField } from '../month-field'
import { EmptySection, SectionCard, SectionItem } from '../section-card'
import { SectionDialog, useSaveSection } from '../section-dialog'

type Editing = Certification | 'new' | null

/** Most recent first; without a date last. */
function sortCertifications(items: readonly Certification[]): Certification[] {
  return [...items].sort((a, b) => (b.issuedAt ?? '').localeCompare(a.issuedAt ?? ''))
}

export function CertificationsSection({ profile }: { profile: Profile }) {
  const [editing, setEditing] = useState<Editing>(null)
  const items = sortCertifications(profile.certifications)
  const current = editing === 'new' ? null : editing

  return (
    <SectionCard
      title="Licenças e certificados"
      onAdd={() => setEditing('new')}
      addLabel="Adicionar certificado"
    >
      {items.length === 0 ? (
        <EmptySection
          text="Certificações de nuvem, cursos com certificado, licenças."
          actionLabel="Adicionar certificado"
          onAction={() => setEditing('new')}
        />
      ) : (
        <ul className="grid gap-4">
          {items.map((item) => (
            <SectionItem
              key={item.id}
              editLabel={`Editar ${item.name}`}
              onEdit={() => setEditing(item)}
            >
              <h3 className="font-medium">{item.name}</h3>
              {item.issuer ? <p className="text-sm">{item.issuer}</p> : null}
              {item.issuedAt ? (
                <p className="text-muted-foreground text-sm">
                  Emitido em {formatYearMonth(item.issuedAt)}
                </p>
              ) : null}
              {item.url ? (
                <a
                  href={item.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex w-fit items-center gap-1 text-ring text-sm hover:underline"
                >
                  Ver credencial
                  <ExternalLink className="size-3.5" aria-hidden="true" />
                </a>
              ) : null}
            </SectionItem>
          ))}
        </ul>
      )}
      <CertificationForm
        key={current?.id ?? (editing ? 'new' : 'closed')}
        open={editing !== null}
        onClose={() => setEditing(null)}
        current={current}
        items={profile.certifications}
      />
    </SectionCard>
  )
}

function CertificationForm({
  open,
  onClose,
  current,
  items,
}: {
  open: boolean
  onClose: () => void
  current: Certification | null
  items: Certification[]
}) {
  const { save, pending, error } = useSaveSection()
  const [errors, setErrors] = useState<FieldErrors>({})
  const saveList = (list: Certification[]) => save({ certifications: sortCertifications(list) })

  async function submit(data: FormData) {
    const parsed = certificationSchema.safeParse({
      id: current?.id ?? crypto.randomUUID(),
      name: String(data.get('name') ?? ''),
      issuer: textOrNull(data.get('issuer')),
      issuedAt: textOrNull(data.get('issuedAt')),
      url: textOrNull(data.get('url')),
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
      title={current ? 'Editar certificado' : 'Adicionar certificado'}
      onSubmit={submit}
      pending={pending}
      error={error}
      onDelete={
        current ? () => saveList(items.filter((entry) => entry.id !== current.id)) : undefined
      }
      deleteLabel="Excluir certificado"
    >
      <FormField
        name="name"
        label="Nome"
        placeholder="Ex.: AWS Certified Solutions Architect – Associate"
        defaultValue={current?.name ?? ''}
        errors={errors.name}
        markRequired
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          name="issuer"
          label="Emitido por"
          placeholder="Ex.: Amazon Web Services"
          defaultValue={current?.issuer ?? ''}
          errors={errors.issuer}
        />
        <MonthField
          name="issuedAt"
          label="Data de emissão"
          defaultValue={current?.issuedAt}
          errors={errors.issuedAt}
        />
      </div>
      <FormField
        name="url"
        label="Link da credencial"
        type="url"
        placeholder="https://"
        defaultValue={current?.url ?? ''}
        errors={errors.url}
      />
    </SectionDialog>
  )
}
