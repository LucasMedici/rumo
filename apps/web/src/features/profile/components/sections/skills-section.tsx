'use client'

import { type Profile, type ProfileSkill, type SkillLevel, skillName } from '@rumo/contracts'
import { useState } from 'react'
import { cn } from '@/lib/utils'
import { groupSkills, SKILL_CATEGORY_LABELS } from '../../format'
import { SKILL_LEVEL_LABELS } from '../../match'
import { EmptySection, SectionCard } from '../section-card'
import { SectionDialog, useSaveSection } from '../section-dialog'
import { SkillsEditor } from '../skills-editor'

const LEVEL_STYLES: Record<SkillLevel, string> = {
  experienced: 'border-primary/50 bg-accent text-accent-foreground',
  learning: 'border-border text-foreground',
  want_to_learn: 'border-dashed border-border text-muted-foreground',
}

/** Competências: what the user knows, by category, with the level of each technology. */
export function SkillsSection({ profile }: { profile: Profile }) {
  const [editing, setEditing] = useState(false)
  const groups = groupSkills(profile.skills)

  return (
    <SectionCard
      title="Competências"
      description="Também contam na nota de compatibilidade das vagas."
      onEdit={profile.skills.length > 0 ? () => setEditing(true) : undefined}
      editLabel="Editar competências"
    >
      {groups.length === 0 ? (
        <EmptySection
          text="As tecnologias que você domina, está aprendendo ou quer aprender."
          actionLabel="Adicionar competências"
          onAction={() => setEditing(true)}
        />
      ) : (
        <>
          <ul className="flex flex-wrap gap-x-4 gap-y-1 text-muted-foreground text-xs">
            {(['experienced', 'learning', 'want_to_learn'] as const).map((level) => (
              <li key={level} className="flex items-center gap-1.5">
                <span
                  aria-hidden="true"
                  className={cn('size-3 rounded-full border', LEVEL_STYLES[level])}
                />
                {SKILL_LEVEL_LABELS[level]}
              </li>
            ))}
          </ul>
          <dl className="grid gap-3">
            {groups.map((group) => (
              <div key={group.category} className="grid gap-1.5 sm:grid-cols-[9rem_1fr]">
                <dt className="pt-1 text-muted-foreground text-sm">
                  {SKILL_CATEGORY_LABELS[group.category]}
                </dt>
                <dd>
                  <ul className="flex flex-wrap gap-1.5">
                    {group.skills.map((entry) => (
                      <li
                        key={entry.skill}
                        className={cn(
                          'rounded-full border px-2.5 py-0.5 text-sm',
                          LEVEL_STYLES[entry.level],
                        )}
                      >
                        {skillName(entry.skill)}
                        <span className="sr-only">: {SKILL_LEVEL_LABELS[entry.level]}</span>
                      </li>
                    ))}
                  </ul>
                </dd>
              </div>
            ))}
          </dl>
        </>
      )}
      <SkillsForm
        key={editing ? 'open' : 'closed'}
        open={editing}
        onClose={() => setEditing(false)}
        skills={profile.skills}
      />
    </SectionCard>
  )
}

function SkillsForm({
  open,
  onClose,
  skills,
}: {
  open: boolean
  onClose: () => void
  skills: ProfileSkill[]
}) {
  const { save, pending, error } = useSaveSection()
  const [value, setValue] = useState<ProfileSkill[]>(skills)
  return (
    <SectionDialog
      open={open}
      onOpenChange={(next) => !next && onClose()}
      title="Competências"
      description="As que você não marcar contam como “não sei”. Clique numa tecnologia para mudar o nível ou remover."
      onSubmit={() => save({ skills: value })}
      pending={pending}
      error={error}
      wide
    >
      <SkillsEditor value={value} onChange={setValue} />
    </SectionDialog>
  )
}
