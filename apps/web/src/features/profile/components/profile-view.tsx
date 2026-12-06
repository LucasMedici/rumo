'use client'

import {
  type Profile,
  type ProfileSkill,
  searchLocations,
  updateProfileSchema,
} from '@rumo/contracts'
import { Check } from 'lucide-react'
import { useState } from 'react'
import { CheckChips } from '@/components/form/check-chips'
import { FormField } from '@/components/form/form-field'
import { FormMessage } from '@/components/form/form-message'
import { TextareaField } from '@/components/form/textarea-field'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { SENIORITY_LABELS, WORK_MODE_LABELS } from '@/features/jobs/format'
import {
  LOCATION_HINTS,
  LOCATION_LABELS,
  parseList,
  SENIORITY_OPTIONS,
  WORK_MODE_OPTIONS,
} from '@/features/searches/format'
import { useProfile, useUpdateProfile } from '../api'
import { SkillsEditor } from './skills-editor'

export function ProfileView() {
  const { data: profile, isPending, isError, refetch } = useProfile()

  return (
    <div className="grid gap-6">
      <div>
        <h1 className="text-balance font-semibold text-2xl tracking-tight">Perfil</h1>
        <p className="text-muted-foreground text-sm">
          O que você sabe e o que procura. O Rumo usa isso para dar a cada vaga uma nota de
          compatibilidade (0 a 100), com os motivos, e para mostrar quais tecnologias você já tem.
        </p>
      </div>
      {isPending ? (
        <div className="grid gap-6" role="status" aria-label="Carregando perfil">
          <Skeleton className="h-64 w-full" />
          <Skeleton className="h-48 w-full" />
        </div>
      ) : isError ? (
        <div className="rounded-xl border border-dashed p-8 text-center">
          <p className="text-muted-foreground text-sm">Não foi possível carregar seu perfil.</p>
          <Button variant="outline" size="sm" className="mt-3" onClick={() => refetch()}>
            Tentar de novo
          </Button>
        </div>
      ) : (
        // key: a saved profile resets the form fields (they read their initial values once).
        <ProfileForm key={profile.updatedAt ?? 'new'} profile={profile} />
      )}
    </div>
  )
}

function ProfileForm({ profile }: { profile: Profile }) {
  const update = useUpdateProfile()
  const [skills, setSkills] = useState<ProfileSkill[]>(profile.skills)
  const [dirty, setDirty] = useState(false)
  const [error, setError] = useState<string>()

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(undefined)
    const data = new FormData(event.currentTarget)
    const parsed = updateProfileSchema.safeParse({
      skills,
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
    try {
      await update.mutateAsync(parsed.data)
      setDirty(false)
    } catch {
      setError('Não foi possível salvar o perfil agora. Tente novamente.')
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      // Only the profile's own fields (they have a name): typing in the search box is not a change.
      onChange={(event) => {
        const field = event.target as unknown as { name?: string }
        if (field.name) setDirty(true)
      }}
      className="grid gap-6"
      noValidate
    >
      <FormMessage error={error} />

      <Card>
        <CardHeader>
          <CardTitle>Tecnologias</CardTitle>
          <CardDescription>
            As que você não marcar contam como “não sei”. Clique numa tecnologia para mudar o nível
            ou remover.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <SkillsEditor
            value={skills}
            onChange={(next) => {
              setSkills(next)
              setDirty(true)
            }}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>O que você procura</CardTitle>
          <CardDescription>
            Vai pesar na nota de compatibilidade das vagas (próxima etapa).
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-5">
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
        </CardContent>
      </Card>

      {/* Stays at the bottom of the screen while editing. */}
      <div className="sticky bottom-4 flex items-center justify-end gap-3 rounded-xl border bg-card/95 p-3 backdrop-blur">
        {dirty ? (
          <span className="text-muted-foreground text-sm">Alterações não salvas</span>
        ) : profile.updatedAt ? (
          <span className="flex items-center gap-1 text-muted-foreground text-sm">
            <Check className="size-3.5 text-primary" aria-hidden="true" />
            Perfil salvo
          </span>
        ) : null}
        <Button type="submit" disabled={update.isPending || !dirty}>
          {update.isPending ? 'Salvando…' : 'Salvar perfil'}
        </Button>
      </div>
    </form>
  )
}
