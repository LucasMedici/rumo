import { type Seniority, type SkillSlug, skillName } from '@rumo/contracts'
import { inferSeniority } from '../../jobs/domain/seniority.js'
import { extractSkills } from '../../jobs/domain/skills.js'

// What the anti-invention check looks for in a text the AI wrote: numbers, technologies and
// seniority. Each must already be in the profile text it came from.

const NUMBER = /\d+(?:[.,]\d+)*/g

/** "1", "200" and "000" of "1.200.000": thousands written in groups. */
const isGrouped = (parts: string[]) =>
  /^[1-9]\d{0,2}$/.test(parts[0] ?? '') && parts.slice(1).every((part) => part.length === 3)

/**
 * A number without its thousands separators and with "." for decimals, since translation may swap
 * them: "1.000" (pt) = "1,000" (en) and "1,5" = "1.5", but "1,5" is never "15". Leading zeros
 * don't count.
 */
function numberValue(raw: string): string {
  const parts = raw.split(/[.,]/)
  const separators = raw.replace(/\d/g, '')
  const whole = (digits: string) => digits.replace(/^0+(?=\d)/, '')
  if (parts.length === 1) return whole(raw)
  // "1.000", "1,200,000"
  if (new Set(separators).size === 1 && isGrouped(parts)) return parts.join('')
  const integer = parts.slice(0, -1)
  const decimals = parts.at(-1)
  // "1,5", "0.75", "1.200,50"
  if (integer.length === 1) return `${whole(integer[0] ?? '')}.${decimals}`
  const thousands = separators.slice(0, -1)
  if (new Set(thousands).size === 1 && !thousands.includes(separators.at(-1) ?? '')) {
    if (isGrouped(integer)) return `${integer.join('')}.${decimals}`
  }
  // Versions and dates ("1.2.3", "12.05.2024").
  return parts.join('.')
}

/** The numbers in a text, as written and as the value they are compared by. */
export function numbersIn(text: string): { raw: string; value: string }[] {
  return [...text.matchAll(NUMBER)].map(([raw]) => ({ raw, value: numberValue(raw) }))
}

/** The value of every number in the texts (what a rewritten text may use). */
export function numberSet(...texts: (string | null | undefined)[]): Set<string> {
  return new Set(texts.flatMap((text) => (text ? numbersIn(text).map((n) => n.value) : [])))
}

/** Technologies of the catalog mentioned in a text (same matching as the jobs). */
export function technologiesIn(text: string): SkillSlug[] {
  return extractSkills('', text)
}

export function technologySet(...texts: (string | null | undefined)[]): Set<string> {
  return new Set(texts.flatMap((text) => (text ? technologiesIn(text) : [])))
}

/** Words that say a technology is being studied or wanted, not used. */
const STUDYING =
  /estud|aprend|cursando|pretend|\bquero\b|gostaria|interess|no[cç][oõ]es|\blearn|\bstud(?:y|ies|ied)|\binterested\b|\bwant to\b|\bplan(?:ning)? to\b/i

/**
 * Technologies a text of the profile presents as used: the sentences about studying or wanting to
 * learn don't count ("Trabalho com Node.js. Estudando Kafka." → Node.js only).
 */
export function practicedTechnologies(...texts: (string | null | undefined)[]): Set<string> {
  const sentences = texts.flatMap((text) => (text ?? '').split(/(?<=[.!?;])\s+|\n+|\s[·|]\s/))
  return technologySet(...sentences.filter((sentence) => !STUDYING.test(sentence)))
}

export type Violation = {
  reason: 'number' | 'technology' | 'seniority' | 'internship'
  term: string
}

/** The first number or technology of `text` that the allowed sets don't have; null if none. */
export function findInvention(
  text: string,
  allowed: { numbers: Set<string>; technologies: Set<string> },
): Violation | null {
  const number = numbersIn(text).find((entry) => !allowed.numbers.has(entry.value))
  if (number) return { reason: 'number', term: number.raw }
  const technology = technologiesIn(text).find((slug) => !allowed.technologies.has(slug))
  if (technology) return { reason: 'technology', term: skillName(technology) }
  return null
}

/**
 * A rewritten title may keep its seniority or drop it, never change it ("Desenvolvedor Pleno" →
 * "Senior Developer" is an invention; → "Software Developer" is not). An internship can't be
 * dropped: without it the title reads as a regular job.
 */
export function seniorityChange(original: string, rewritten: string): Violation | null {
  const before = inferSeniority(original)
  const after = inferSeniority(rewritten)
  if (after === before) return null
  if (after === null) return before === 'intern' ? { reason: 'internship', term: original } : null
  return { reason: 'seniority', term: after }
}

/**
 * Seniority claims in free text (summaries, bullets), written for prose rather than job titles:
 * "principal" alone is a common Portuguese word and "mid-sized" or "the director" aren't claims,
 * so only role phrases count.
 */
const CLAIMS: [RegExp, Seniority][] = [
  [/\b(intern|internship|estagi[aá]ri[oa]|trainee)\b/i, 'intern'],
  [/\b(junior|j[uú]nior|jr\.)(?=\W|$)/i, 'junior'],
  [/\b(mid[- ]level|pleno)\b/i, 'mid'],
  [/\b(senior|s[eê]nior|sr\.)(?=\W|$)/i, 'senior'],
  [/\b(staff (?:software )?(?:engineer|developer)|especialista)\b/i, 'staff'],
  [
    /\bprincipal (?:software )?(?:engineer|developer|architect)\b|\b(?:engenheir[oa]|desenvolvedor[a]?|arquitet[oa]) principal\b/i,
    'principal',
  ],
  [
    /\b(tech(?:nical)? lead(?:er)?|team lead(?:er)?|lead (?:software )?(?:engineer|developer)|l[ií]der t[eé]cnic[oa]|l[ií]der de equipe)\b/i,
    'lead',
  ],
  [
    /\b(engineering manager|head of engineering|cto|gerente de (?:engenharia|tecnologia|desenvolvimento)|coordenador[a]? de (?:engenharia|tecnologia|desenvolvimento)|diretor[a]? de (?:engenharia|tecnologia))\b/i,
    'manager',
  ],
]

const SEMI_SENIOR = /\b(semi[- ]?s[eê]nior|ssr)\b/gi

/** The steps of the career ladder; lead and manager are roles outside it. */
const RANK: Partial<Record<Seniority, number>> = {
  intern: 0,
  junior: 1,
  mid: 2,
  senior: 3,
  staff: 4,
  principal: 5,
}

/** Every seniority a free text claims ("Senior engineer and tech lead" → senior, lead). */
export function seniorityClaims(text: string): Seniority[] {
  const found = new Set<Seniority>()
  // "Semi Senior" is mid-level, not senior.
  const rest = text.replace(SEMI_SENIOR, ' ')
  if (rest !== text) found.add('mid')
  for (const [pattern, seniority] of CLAIMS) if (pattern.test(rest)) found.add(seniority)
  return [...found]
}

/**
 * The first seniority `text` claims above what the profile shows: a step of the ladder higher
 * than the highest one in `allowed` (junior when the profile shows none), or a lead/manager role
 * that isn't in `allowed`. Null when there is none.
 */
export function seniorityInvention(text: string, allowed: Set<Seniority>): Violation | null {
  const ranks = [...allowed].flatMap((level) => RANK[level] ?? [])
  const highest = ranks.length > 0 ? Math.max(...ranks) : 1
  for (const claim of seniorityClaims(text)) {
    const rank = RANK[claim]
    const ok = rank === undefined ? allowed.has(claim) : rank <= highest
    if (!ok) return { reason: 'seniority', term: claim }
  }
  return null
}

/** The seniorities a profile shows: its titles (read as titles) and what its texts claim. */
export function senioritySet(
  titles: (string | null | undefined)[],
  texts: (string | null | undefined)[] = [],
): Set<Seniority> {
  const levels = new Set<Seniority>()
  for (const title of titles) {
    const level = title ? inferSeniority(title) : null
    if (level) levels.add(level)
  }
  for (const text of texts) for (const level of text ? seniorityClaims(text) : []) levels.add(level)
  return levels
}
