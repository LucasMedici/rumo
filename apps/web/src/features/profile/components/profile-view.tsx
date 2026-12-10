'use client'

import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useMe } from '@/features/identity/use-me'
import { useProfile } from '../api'
import { AboutSection } from './sections/about-section'
import { CertificationsSection } from './sections/certifications-section'
import { EducationSection } from './sections/education-section'
import { ExperienceSection } from './sections/experience-section'
import { HeaderSection } from './sections/header-section'
import { LanguagesSection } from './sections/languages-section'
import { PreferencesSection } from './sections/preferences-section'
import { ProjectsSection } from './sections/projects-section'
import { SkillsSection } from './sections/skills-section'

/**
 * The profile like a LinkedIn page: each section shows its content and saves on its own. It is
 * the base of the generated resumes and of the jobs' Match Score.
 */
export function ProfileView() {
  const { data: profile, isPending, isError, refetch } = useProfile()
  const { data: me } = useMe()

  return (
    <div className="grid gap-4">
      <div className="mb-2">
        <h1 className="text-balance font-semibold text-2xl tracking-tight">Perfil</h1>
        <p className="text-pretty text-muted-foreground text-sm">
          Sua trajetória, como no LinkedIn. É a base dos currículos que o Rumo gera para cada vaga
          (que só reorganizam o que está aqui, nunca inventam) e da nota de compatibilidade.
        </p>
      </div>
      {isPending ? (
        <div className="grid gap-4" role="status" aria-label="Carregando perfil">
          <Skeleton className="h-64 w-full" />
          <Skeleton className="h-32 w-full" />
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
        <>
          <HeaderSection profile={profile} me={me} />
          <AboutSection profile={profile} />
          <ExperienceSection profile={profile} />
          <SkillsSection profile={profile} />
          <EducationSection profile={profile} />
          <CertificationsSection profile={profile} />
          <ProjectsSection profile={profile} />
          <LanguagesSection profile={profile} />
          <PreferencesSection profile={profile} />
        </>
      )}
    </div>
  )
}
