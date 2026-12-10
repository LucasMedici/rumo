import {
  type Experience,
  type LanguageLevel,
  type ProfileSkill,
  type SkillCategory,
  type SkillLevel,
  skillCatalog,
  skillCategories,
  skillName,
} from '@rumo/contracts'

export const LANGUAGE_LEVEL_LABELS: Record<LanguageLevel, string> = {
  basic: 'Básico',
  intermediate: 'Intermediário',
  advanced: 'Avançado',
  fluent: 'Fluente',
  native: 'Nativo',
}

export const SKILL_CATEGORY_LABELS: Record<SkillCategory, string> = {
  language: 'Linguagens',
  backend: 'Backend',
  frontend: 'Frontend',
  mobile: 'Mobile',
  database: 'Bancos de dados',
  cloud: 'Nuvem',
  devops: 'DevOps',
  messaging: 'Mensageria',
  ai: 'IA',
  data: 'Dados',
  testing: 'Testes',
  practice: 'Práticas',
}

const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']

/** "2024-03" → "mar de 2024". */
export function formatYearMonth(value: string): string {
  const [year, month] = value.split('-').map(Number)
  return `${MONTHS[(month ?? 1) - 1]} de ${year}`
}

/** Whole months between two "YYYY-MM", counting both ends (jan–mar = 3 months, like LinkedIn). */
export function monthsBetween(start: string, end: string): number {
  const [startYear = 0, startMonth = 0] = start.split('-').map(Number)
  const [endYear = 0, endMonth = 0] = end.split('-').map(Number)
  return Math.max(0, (endYear - startYear) * 12 + (endMonth - startMonth) + 1)
}

/** 27 → "2 anos e 3 meses". */
export function formatDuration(months: number): string {
  const years = Math.floor(months / 12)
  const rest = months % 12
  const parts = [
    years > 0 ? `${years} ${years === 1 ? 'ano' : 'anos'}` : null,
    rest > 0 ? `${rest} ${rest === 1 ? 'mês' : 'meses'}` : null,
  ].filter(Boolean)
  return parts.join(' e ') || 'menos de 1 mês'
}

/** The current month as "YYYY-MM". */
export function currentYearMonth(now = new Date()): string {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
}

/**
 * "jan de 2022 – o momento · 2 anos e 3 meses". Dates are optional in education: with only one,
 * it shows just that one, without a duration.
 */
export function formatPeriod(
  start: string | null,
  end: string | null,
  { current = false, now = new Date() } = {},
): string | null {
  if (!start) return end ? formatYearMonth(end) : null
  const until = end ?? (current ? currentYearMonth(now) : null)
  if (!until) return formatYearMonth(start)
  const range = `${formatYearMonth(start)} – ${end ? formatYearMonth(end) : 'o momento'}`
  return `${range} · ${formatDuration(monthsBetween(start, until))}`
}

/** Current jobs first, then the most recent end, then the most recent start (like LinkedIn). */
export function sortExperiences<T extends Pick<Experience, 'startDate' | 'endDate'>>(
  items: readonly T[],
): T[] {
  const end = (item: T) => item.endDate ?? '9999-12'
  return [...items].sort(
    (a, b) => end(b).localeCompare(end(a)) || b.startDate.localeCompare(a.startDate),
  )
}

/** One item per line, without empty lines or the bullet markers pasted from a resume. */
export function parseLines(text: string): string[] {
  return text
    .split('\n')
    .map((line) => line.replace(/^\s*(?:[-*•·–]|\d+[.)])\s*/, '').trim())
    .filter(Boolean)
}

/** A trimmed form value, or null when empty (the contracts use null for "not informed"). */
export function textOrNull(value: FormDataEntryValue | null): string | null {
  const text = typeof value === 'string' ? value.trim() : ''
  return text ? text : null
}

/** "https://www.linkedin.com/in/fulano/" → "linkedin.com/in/fulano". */
export function displayUrl(url: string): string {
  return url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')
}

const categoryOf = new Map<string, SkillCategory>(
  skillCatalog.map((skill) => [skill.slug, skill.category]),
)

const LEVEL_ORDER: Record<SkillLevel, number> = { experienced: 0, learning: 1, want_to_learn: 2 }

/** The technologies grouped by the catalog's categories, the strongest first in each. */
export function groupSkills(skills: readonly ProfileSkill[]) {
  return skillCategories
    .map((category) => ({
      category,
      skills: skills
        .filter((entry) => categoryOf.get(entry.skill) === category)
        .sort(
          (a, b) =>
            LEVEL_ORDER[a.level] - LEVEL_ORDER[b.level] ||
            skillName(a.skill).localeCompare(skillName(b.skill)),
        ),
    }))
    .filter((group) => group.skills.length > 0)
}

/** Digits of a Brazilian phone without the country code: "+55 11 93472-3219" → "11934723219". */
export function nationalPhoneDigits(value: string | null | undefined): string {
  const digits = (value ?? '').replace(/\D/g, '')
  return (digits.length > 11 && digits.startsWith('55') ? digits.slice(2) : digits).slice(0, 11)
}

/** The mask while typing: "1193472" → "(11) 9347-2", 11 digits → "(11) 93472-3219". */
export function formatNationalPhone(value: string): string {
  const digits = nationalPhoneDigits(value)
  if (digits.length <= 2) return digits ? `(${digits}` : ''
  const area = `(${digits.slice(0, 2)}) `
  const number = digits.slice(2)
  const split = number.length > 8 ? 5 : 4
  return number.length <= split
    ? area + number
    : `${area}${number.slice(0, split)}-${number.slice(split)}`
}

/**
 * The phone as saved (international format, ready for any resume): "+55 11 93472-3219". Null when
 * empty; undefined when incomplete (DDD + 8 or 9 digits).
 */
export function toInternationalPhone(value: string): string | null | undefined {
  const digits = nationalPhoneDigits(value)
  if (!digits) return null
  if (digits.length < 10) return undefined
  const number = digits.slice(2)
  const split = number.length - 4
  return `+55 ${digits.slice(0, 2)} ${number.slice(0, split)}-${number.slice(split)}`
}
