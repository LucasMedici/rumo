import type { LanguageLevel } from './profile.ts'
import type { ResumeContent, ResumeLanguage } from './resumes.ts'

// How a resume is written out, shared by the screen (web) and the PDF (API) so both say the same.

const LOCALES: Record<ResumeLanguage, string> = { pt: 'pt-BR', en: 'en-US' }

/** The resume's own texts, in its language. */
export const RESUME_TEXTS: Record<
  ResumeLanguage,
  {
    summary: string
    experience: string
    skills: string
    projects: string
    education: string
    certifications: string
    languages: string
    present: string
    remote: string
    levels: Record<LanguageLevel, string>
  }
> = {
  pt: {
    summary: 'Resumo',
    experience: 'Experiência',
    skills: 'Competências',
    projects: 'Projetos',
    education: 'Formação',
    certifications: 'Certificações',
    languages: 'Idiomas',
    present: 'o momento',
    remote: 'Remoto',
    levels: {
      basic: 'Básico',
      intermediate: 'Intermediário',
      advanced: 'Avançado',
      fluent: 'Fluente',
      native: 'Nativo',
    },
  },
  en: {
    summary: 'Summary',
    experience: 'Experience',
    skills: 'Skills',
    projects: 'Projects',
    education: 'Education',
    certifications: 'Certifications',
    languages: 'Languages',
    present: 'Present',
    remote: 'Remote',
    levels: {
      basic: 'Basic',
      intermediate: 'Intermediate',
      advanced: 'Advanced',
      fluent: 'Fluent',
      native: 'Native',
    },
  },
}

/** "mar. de 2024" / "Mar 2024". */
export function formatResumeMonth(value: string, language: ResumeLanguage): string {
  const [year, month] = value.split('-').map(Number)
  return new Intl.DateTimeFormat(LOCALES[language], {
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(year ?? 2000, (month ?? 1) - 1, 1)))
}

/** "Mar 2021 – Present"; null without dates. */
export function formatResumePeriod(
  start: string | null,
  end: string | null,
  language: ResumeLanguage,
  { current = false } = {},
): string | null {
  const from = start ? formatResumeMonth(start, language) : null
  const to = end
    ? formatResumeMonth(end, language)
    : current
      ? RESUME_TEXTS[language].present
      : null
  if (from && to) return `${from} – ${to}`
  return from ?? to
}

/** Where an experience happened: its location, or "Remote" for remote jobs without one. */
export function experiencePlace(
  experience: ResumeContent['experiences'][number],
  language: ResumeLanguage,
): string | null {
  if (experience.location) return experience.location
  return experience.workMode === 'remote' ? RESUME_TEXTS[language].remote : null
}

/** "https://www.linkedin.com/in/fulano/" → "linkedin.com/in/fulano". */
export function displayUrl(url: string): string {
  return url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')
}

/** Where to find the person, in the order it is shown. */
export function resumeContacts({ location, contact }: ResumeContent): string[] {
  const links = [contact.linkedinUrl, contact.githubUrl, contact.websiteUrl]
  return [
    location,
    contact.email,
    contact.phone,
    ...links.map((url) => url && displayUrl(url)),
  ].filter((entry): entry is string => Boolean(entry))
}
