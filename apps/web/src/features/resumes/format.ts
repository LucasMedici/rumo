import type {
  LanguageLevel,
  ResumeContent,
  ResumeCorrection,
  ResumeLanguage,
} from '@rumo/contracts'
import { aiErrorMessage } from '../settings/ai-format'

export const RESUME_LANGUAGE_LABELS: Record<ResumeLanguage, string> = {
  pt: 'Português',
  en: 'Inglês',
}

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

const usd = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 2,
  maximumFractionDigits: 4,
})
const integer = new Intl.NumberFormat('pt-BR')

/** "US$ 0,0019" (small costs keep 4 decimals). */
export function formatCost(value: number): string {
  return usd.format(value)
}

export function formatTokens(value: number): string {
  return integer.format(value)
}

export const CORRECTION_SECTION_LABELS: Record<ResumeCorrection['section'], string> = {
  headline: 'Título',
  summary: 'Resumo',
  experience: 'Experiência',
  project: 'Projeto',
  education: 'Formação',
  language: 'Idioma',
}

const SENIORITY_WORDS: Record<string, string> = {
  intern: 'estágio',
  junior: 'júnior',
  mid: 'pleno',
  senior: 'sênior',
  staff: 'especialista',
  principal: 'principal',
  lead: 'liderança técnica',
  manager: 'gestão',
}

/** What the check covers, without promising more than the code does. */
export const CHECK_LIMITS =
  'A checagem é automática e cobre números, tecnologias conhecidas pelo Rumo e senioridade. Ela não pega tudo: leia o currículo antes de enviar.'

/** Why Rumo discarded a piece of AI text, in plain words. */
export function correctionReason(correction: ResumeCorrection): string {
  switch (correction.reason) {
    case 'number':
      return `o número ${correction.term} não está no seu perfil`
    case 'technology':
      return `${correction.term} não aparece nessa parte do seu perfil`
    case 'seniority':
      return `mudou a senioridade para ${SENIORITY_WORDS[correction.term] ?? correction.term}`
    case 'internship':
      return 'deixou de dizer que era um estágio'
  }
}

/** pt-BR message for an error while generating or loading resumes. */
export function resumeErrorMessage(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error ? String(error.code) : null
  switch (code) {
    case 'PROFILE_INCOMPLETE':
      return 'Cadastre ao menos uma experiência no Perfil: é dela que o currículo sai.'
    case 'NOT_FOUND':
      return 'Não encontrado: pode ter sido apagado.'
    case 'RESUME_IN_PROGRESS':
      return 'Já há um currículo sendo gerado para esta vaga. Espere ele terminar.'
    case 'RATE_LIMITED':
      return 'Muitas gerações seguidas. Espere um minuto e tente de novo.'
    default:
      return aiErrorMessage(error)
  }
}

/** Where to fix an error, when it's in another screen. */
export function resumeErrorAction(error: unknown): { href: string; label: string } | null {
  const code =
    typeof error === 'object' && error !== null && 'code' in error ? String(error.code) : null
  if (code === 'PROFILE_INCOMPLETE') return { href: '/profile', label: 'Ir para o Perfil' }
  if (code === 'AI_NOT_CONNECTED' || code === 'AI_MODEL_NOT_SELECTED') {
    return { href: '/settings', label: 'Ir para as Configurações' }
  }
  return null
}
