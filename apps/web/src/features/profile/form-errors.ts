import type { z } from 'zod'
import type { FieldErrors } from '@/features/jobs/form-errors'

const URL_MESSAGE = 'Informe um link válido, começando com http:// ou https://.'
const MONTH_MESSAGE = 'Informe o mês e o ano.'

/** pt-BR messages per field of the profile sections; the shared schemas speak English. */
const MESSAGES: Record<string, Partial<Record<string, string>> & { default: string }> = {
  fullName: { default: 'Nome muito longo (máximo de 100 caracteres).' },
  headline: { default: 'Título muito longo (máximo de 220 caracteres).' },
  location: { default: 'Localização muito longa (máximo de 100 caracteres).' },
  about: { default: 'Texto muito longo (máximo de 2.600 caracteres).' },
  email: { default: 'Informe um e-mail válido.' },
  phone: { default: 'Telefone muito longo.' },
  linkedinUrl: { default: URL_MESSAGE },
  githubUrl: { default: URL_MESSAGE },
  websiteUrl: { default: URL_MESSAGE },
  url: { default: URL_MESSAGE },
  title: { too_small: 'Informe o cargo.', default: 'Cargo muito longo.' },
  company: { too_small: 'Informe a empresa.', default: 'Nome muito longo.' },
  institution: { too_small: 'Informe a instituição.', default: 'Nome muito longo.' },
  name: { too_small: 'Informe o nome.', default: 'Nome muito longo.' },
  language: { too_small: 'Informe o idioma.', default: 'Nome muito longo.' },
  degree: { default: 'Texto muito longo.' },
  field: { default: 'Texto muito longo.' },
  issuer: { default: 'Nome muito longo.' },
  startDate: { default: MONTH_MESSAGE },
  endDate: { custom: 'O fim precisa ser depois do início.', default: MONTH_MESSAGE },
  issuedAt: { default: MONTH_MESSAGE },
  description: { default: 'Texto muito longo.' },
  highlights: {
    too_big: 'Até 20 itens, com no máximo 300 caracteres cada.',
    default: 'Até 20 itens, com no máximo 300 caracteres cada.',
  },
  skills: { default: 'Até 30 tecnologias.' },
}

/**
 * Errors of one section's form (from the shared Zod schema), by field: the last name in the path
 * (`contact.linkedinUrl` → linkedinUrl, `highlights.3` → highlights).
 */
export function profileFieldErrors(error: z.ZodError): FieldErrors {
  const errors: FieldErrors = {}
  for (const issue of error.issues) {
    const field = String(issue.path.findLast((key) => typeof key === 'string') ?? 'form')
    const messages = MESSAGES[field]
    errors[field] ??= [messages?.[issue.code] ?? messages?.default ?? 'Valor inválido.']
  }
  return errors
}
