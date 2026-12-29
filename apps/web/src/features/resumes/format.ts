import type { ResumeCorrection, ResumeLanguage, ResumeWarning } from '@rumo/contracts'
import { aiErrorMessage } from '../settings/ai-format'

export const RESUME_LANGUAGE_LABELS: Record<ResumeLanguage, string> = {
  pt: 'Português',
  en: 'Inglês',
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

export const WARNING_SECTION_LABELS: Record<ResumeWarning['section'], string> = {
  ...CORRECTION_SECTION_LABELS,
  skills: 'Competências',
  certification: 'Certificação',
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

/** Why a text the user wrote deserves a second look, in plain words. */
export function warningReason({ reason, term }: ResumeWarning): string {
  switch (reason) {
    case 'number':
      return `o número ${term} não está no seu Perfil. Confere?`
    case 'technology':
      return `o seu Perfil não mostra experiência com ${term}. Confere?`
    case 'seniority':
      return `o seu Perfil não mostra ${SENIORITY_WORDS[term] ?? term}. Confere?`
    case 'internship':
      return 'deixou de dizer que era um estágio. É isso mesmo?'
    case 'fact':
      return `“${term}” não está no seu Perfil. Confere?`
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
    case 'RESUME_NOT_FINALIZED':
      return 'Finalize o currículo antes de baixar o PDF.'
    case 'RESUME_WITHOUT_NAME':
      return 'O currículo está sem o seu nome. Preencha em Editar antes de finalizar.'
    case 'RATE_LIMITED':
      return 'Muitos pedidos seguidos. Espere um minuto e tente de novo.'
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
