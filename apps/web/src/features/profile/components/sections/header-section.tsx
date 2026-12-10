'use client'

import { type MeResponse, type Profile, updateProfileSchema } from '@rumo/contracts'
import { Globe, Link2, Mail, MapPin, Phone } from 'lucide-react'
import { useState } from 'react'
import { FormField } from '@/components/form/form-field'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import type { FieldErrors } from '@/features/jobs/form-errors'
import { profileFieldErrors } from '../../form-errors'
import { displayUrl, textOrNull, toInternationalPhone } from '../../format'
import { LocationField } from '../location-field'
import { PhoneField } from '../phone-field'
import { SectionDialog, useSaveSection } from '../section-dialog'

/** "Fulano de Tal" → "FT". */
function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean)
  const first = words[0]?.[0] ?? ''
  const last = words.length > 1 ? (words.at(-1)?.[0] ?? '') : ''
  return (first + last).toUpperCase() || '?'
}

/** Name, headline, where the user lives and how to reach them: the top of the resume. */
export function HeaderSection({ profile, me }: { profile: Profile; me: MeResponse | undefined }) {
  const [editing, setEditing] = useState(false)
  const name = profile.fullName ?? me?.name ?? null
  const { contact } = profile
  const links = [
    contact.email ? { icon: Mail, label: contact.email, href: `mailto:${contact.email}` } : null,
    contact.phone ? { icon: Phone, label: contact.phone, href: `tel:${contact.phone}` } : null,
    contact.linkedinUrl
      ? { icon: Link2, label: displayUrl(contact.linkedinUrl), href: contact.linkedinUrl }
      : null,
    contact.githubUrl
      ? { icon: Link2, label: displayUrl(contact.githubUrl), href: contact.githubUrl }
      : null,
    contact.websiteUrl
      ? { icon: Globe, label: displayUrl(contact.websiteUrl), href: contact.websiteUrl }
      : null,
  ].filter((link) => link !== null)

  return (
    <Card className="gap-0 overflow-hidden pt-0">
      <div className="h-24 bg-linear-to-r from-accent via-accent/70 to-primary/40" />
      <div className="grid gap-4 px-(--card-spacing)">
        <div className="flex items-end justify-between gap-3">
          <div
            aria-hidden="true"
            className="-mt-12 flex size-24 items-center justify-center rounded-full border-4 border-card bg-primary font-semibold text-3xl text-primary-foreground"
          >
            {initials(name ?? '?')}
          </div>
          <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
            Editar
          </Button>
        </div>
        <div className="grid gap-1">
          <h2 className="text-balance font-semibold text-2xl tracking-tight">
            {name ?? 'Seu nome'}
          </h2>
          {profile.headline ? (
            <p className="text-pretty text-base">{profile.headline}</p>
          ) : (
            <p className="text-muted-foreground text-sm">
              Adicione um título profissional, como “Engenheiro de Software Backend · Node.js”.
            </p>
          )}
          {profile.location ? (
            <p className="flex items-center gap-1.5 text-muted-foreground text-sm">
              <MapPin className="size-3.5" aria-hidden="true" />
              {profile.location}
            </p>
          ) : null}
        </div>
        {links.length > 0 ? (
          <ul className="flex flex-wrap gap-x-4 gap-y-2 text-sm">
            {links.map(({ icon: Icon, label, href }) => (
              <li key={href}>
                <a
                  href={href}
                  target={href.startsWith('http') ? '_blank' : undefined}
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-ring hover:underline"
                >
                  <Icon className="size-3.5" aria-hidden="true" />
                  {label}
                </a>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
      <HeaderDialog open={editing} onOpenChange={setEditing} profile={profile} me={me} />
    </Card>
  )
}

function HeaderDialog({
  open,
  onOpenChange,
  profile,
  me,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  profile: Profile
  me: MeResponse | undefined
}) {
  const { save, pending, error } = useSaveSection()
  const [errors, setErrors] = useState<FieldErrors>({})
  const { contact } = profile

  async function submit(data: FormData) {
    const phone = toInternationalPhone(String(data.get('phone') ?? ''))
    if (phone === undefined) {
      setErrors({ phone: ['Telefone incompleto: informe o DDD e o número.'] })
      return false
    }
    const parsed = updateProfileSchema.safeParse({
      fullName: textOrNull(data.get('fullName')),
      headline: textOrNull(data.get('headline')),
      location: textOrNull(data.get('location')),
      contact: {
        email: textOrNull(data.get('email')),
        phone,
        linkedinUrl: textOrNull(data.get('linkedinUrl')),
        githubUrl: textOrNull(data.get('githubUrl')),
        websiteUrl: textOrNull(data.get('websiteUrl')),
      },
    })
    if (!parsed.success) {
      setErrors(profileFieldErrors(parsed.error))
      return false
    }
    setErrors({})
    return save(parsed.data)
  }

  return (
    <SectionDialog
      open={open}
      onOpenChange={(next) => {
        if (!next) setErrors({})
        onOpenChange(next)
      }}
      title="Dados principais"
      description="Aparecem no topo dos currículos."
      onSubmit={submit}
      pending={pending}
      error={error}
    >
      <FormField
        name="fullName"
        label="Nome completo"
        defaultValue={profile.fullName ?? me?.name ?? ''}
        errors={errors.fullName}
        autoComplete="name"
      />
      <FormField
        name="headline"
        label="Título profissional"
        placeholder="Ex.: Engenheiro de Software Backend · Node.js e TypeScript"
        defaultValue={profile.headline ?? ''}
        errors={errors.headline}
      />
      <LocationField
        name="location"
        label="Onde você mora"
        hint="Escolha na lista: cidades do Brasil ou o país, se você mora fora."
        defaultValue={profile.location}
        errors={errors.location}
      />
      <fieldset className="grid gap-4">
        <legend className="mb-3 font-medium text-sm">Contato</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            name="email"
            label="E-mail"
            type="email"
            defaultValue={contact.email ?? me?.email ?? ''}
            errors={errors.email}
            autoComplete="email"
          />
          <PhoneField
            name="phone"
            label="Telefone"
            defaultValue={contact.phone}
            errors={errors.phone}
          />
        </div>
        <FormField
          name="linkedinUrl"
          label="LinkedIn"
          type="url"
          placeholder="https://www.linkedin.com/in/seu-perfil"
          defaultValue={contact.linkedinUrl ?? ''}
          errors={errors.linkedinUrl}
        />
        <FormField
          name="githubUrl"
          label="GitHub"
          type="url"
          placeholder="https://github.com/seu-usuario"
          defaultValue={contact.githubUrl ?? ''}
          errors={errors.githubUrl}
        />
        <FormField
          name="websiteUrl"
          label="Site ou portfólio"
          type="url"
          placeholder="https://"
          defaultValue={contact.websiteUrl ?? ''}
          errors={errors.websiteUrl}
        />
      </fieldset>
    </SectionDialog>
  )
}
