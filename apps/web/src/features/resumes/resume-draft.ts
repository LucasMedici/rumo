import {
  type Resume,
  type ResumeContent,
  skillCatalog,
  skillName,
  type UpdateResumeInput,
  updateResumeSchema,
} from '@rumo/contracts'
import type { z } from 'zod'

// The resume being edited: the same content, with a key per item so the fields keep their place
// when the user reorders or removes something.

let lastKey = 0
const newKey = () => `item-${++lastKey}`

type Keyed<T> = T & { key: string }
export type DraftLine = { key: string; text: string }
type ListName = 'projects' | 'education' | 'certifications' | 'languages'
export type DraftExperience = Keyed<
  Omit<ResumeContent['experiences'][number], 'highlights'> & { highlights: DraftLine[] }
>
export type ResumeDraft = Omit<ResumeContent, 'experiences' | ListName> & {
  experiences: DraftExperience[]
} & { [Name in ListName]: Keyed<ResumeContent[Name][number]>[] }

const keyed = <T extends object>(items: T[]): Keyed<T>[] =>
  items.map((item) => ({ ...item, key: newKey() }))
const withoutKeys = <T extends { key: string }>(items: T[]): Omit<T, 'key'>[] =>
  items.map(({ key: _, ...item }) => item)

export const newLine = (text = ''): DraftLine => ({ key: newKey(), text })

/** An empty item of each list, for the "Adicionar" buttons. */
export const newItem = {
  experiences: (): DraftExperience => ({
    key: newKey(),
    title: '',
    company: '',
    location: null,
    workMode: null,
    startDate: '',
    endDate: null,
    highlights: [newLine()],
  }),
  projects: () => ({ key: newKey(), name: '', description: null, url: null }),
  education: () => ({
    key: newKey(),
    institution: '',
    degree: null,
    field: null,
    startDate: null,
    endDate: null,
  }),
  certifications: () => ({ key: newKey(), name: '', issuer: null, issuedAt: null, url: null }),
  languages: () => ({ key: newKey(), language: '', level: 'intermediate' as const }),
}

export function toDraft(content: ResumeContent): ResumeDraft {
  return {
    ...content,
    experiences: content.experiences.map((experience) => ({
      ...experience,
      key: newKey(),
      highlights: experience.highlights.map(newLine),
    })),
    projects: keyed(content.projects),
    education: keyed(content.education),
    certifications: keyed(content.certifications),
    languages: keyed(content.languages),
  }
}

/** The draft as the API receives it. */
export function toContent(draft: ResumeDraft): ResumeContent {
  return {
    ...draft,
    experiences: withoutKeys(draft.experiences).map((experience) => ({
      ...experience,
      highlights: experience.highlights.map((line) => line.text),
    })),
    projects: withoutKeys(draft.projects),
    education: withoutKeys(draft.education),
    certifications: withoutKeys(draft.certifications),
    languages: withoutKeys(draft.languages),
  }
}

/** Whether there is something to save. */
export const draftChanged = (draft: ResumeDraft, saved: ResumeContent) =>
  JSON.stringify(toContent(draft)) !== JSON.stringify(toContent(toDraft(saved)))

/** Without the topics left blank: they are not an error, just not there. */
export const withoutBlankLines = (draft: ResumeDraft): ResumeDraft => ({
  ...draft,
  experiences: draft.experiences.map((experience) => ({
    ...experience,
    highlights: experience.highlights.filter((line) => line.text.trim()),
  })),
})

/** The list with the item at `index` one place up (-1) or down (1); the same list at the ends. */
export function move<T>(items: T[], index: number, step: -1 | 1): T[] {
  const item = items[index]
  const other = items[index + step]
  if (item === undefined || other === undefined) return items
  const next = [...items]
  next[index] = other
  next[index + step] = item
  return next
}

/** A typed skill: the catalog's slug when Rumo knows it by that name, else the text itself. */
export function skillFromText(text: string): string {
  const typed = text.replace(/\s+/g, ' ').trim()
  const same = (name: string) => name.toLowerCase() === typed.toLowerCase()
  return skillCatalog.find((skill) => same(skill.name) || skill.aliases.some(same))?.slug ?? typed
}

/** Whether the list already has it, by slug or by the name on screen. */
export const hasSkill = (skills: string[], skill: string) =>
  skills.some((entry) => skillName(entry).toLowerCase() === skillName(skill).toLowerCase())

const REQUIRED: Record<string, string> = {
  fullName: 'Informe o nome.',
  title: 'Informe o cargo.',
  company: 'Informe a empresa.',
  name: 'Informe o nome.',
  institution: 'Informe a instituição.',
  language: 'Informe o idioma.',
}
const URL_FIELDS = new Set(['url', 'linkedinUrl', 'githubUrl', 'websiteUrl'])
const MONTH_FIELDS = new Set(['startDate', 'endDate', 'issuedAt'])

function message(issue: z.core.$ZodIssue): string {
  const field = String(issue.path.findLast((key) => typeof key === 'string') ?? '')
  if (issue.code === 'too_small' || (field === 'fullName' && issue.code === 'invalid_type')) {
    return REQUIRED[field] ?? 'Preencha este campo.'
  }
  if (issue.code === 'too_big') {
    return typeof issue.path.at(-1) === 'string' && issue.origin === 'array'
      ? `Itens demais: o máximo é ${issue.maximum}.`
      : `Texto muito longo: o máximo é ${issue.maximum} caracteres.`
  }
  if (issue.code === 'custom' && field === 'endDate') return 'O fim precisa ser depois do início.'
  if (URL_FIELDS.has(field)) return 'Informe um link válido, começando com http:// ou https://.'
  if (MONTH_FIELDS.has(field)) return 'Informe o mês e o ano.'
  if (field === 'email') return 'Informe um e-mail válido.'
  return 'Valor inválido.'
}

/** Errors by field, named like the inputs ("experiences.0.title"). */
export type DraftErrors = Record<string, string[]>

/** Checks the draft with the API's own schema. */
export function parseDraft(
  draft: ResumeDraft,
): { input: UpdateResumeInput; errors?: never } | { input?: never; errors: DraftErrors } {
  const parsed = updateResumeSchema.safeParse({ content: toContent(draft) })
  if (parsed.success) return { input: parsed.data }
  const errors: DraftErrors = {}
  for (const issue of parsed.error.issues) {
    errors[issue.path.slice(1).join('.')] ??= [message(issue)]
  }
  return { errors }
}

/** "Nome - Cargo - Empresa.pdf", without what file names can't have. */
export function pdfFileName({
  content,
  jobTitle,
  companyName,
}: Pick<Resume, 'content' | 'jobTitle' | 'companyName'>): string {
  const name = [content.fullName, jobTitle, companyName]
    .map((part) =>
      (part ?? '')
        .replace(/[\\/:*?"<>|\p{Cc}]+/gu, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 60)
        .trim(),
    )
    .filter(Boolean)
    .join(' - ')
  return `${name || 'Curriculo'}.pdf`
}
