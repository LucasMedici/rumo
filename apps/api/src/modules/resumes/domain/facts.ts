import { type Seniority, type SkillSlug, skillName } from '@rumo/contracts'
import { inferSeniority } from '../../jobs/domain/seniority.js'
import { extractSkills } from '../../jobs/domain/skills.js'

// What the anti-invention check looks for in a text the AI wrote: numbers, technologies and
// seniority. Each must already be in the profile text it came from.

const NUMBER = /\d+(?:[.,]\d+)*/g

/**
 * The numbers in a text, compared by their digits only: "1.000" (pt) = "1,000" (en) and
 * "1,5" = "1.5", since translation may swap the separators. Leading zeros don't count.
 */
export function numbersIn(text: string): { raw: string; digits: string }[] {
  return [...text.matchAll(NUMBER)].map(([raw]) => ({
    raw,
    digits: raw.replace(/[.,]/g, '').replace(/^0+(?=\d)/, ''),
  }))
}

/** The digits of every number in the texts (what a rewritten text may use). */
export function numberSet(...texts: (string | null | undefined)[]): Set<string> {
  return new Set(texts.flatMap((text) => (text ? numbersIn(text).map((n) => n.digits) : [])))
}

/** Technologies of the catalog mentioned in a text (same matching as the jobs). */
export function technologiesIn(text: string): SkillSlug[] {
  return extractSkills('', text)
}

export function technologySet(...texts: (string | null | undefined)[]): Set<string> {
  return new Set(texts.flatMap((text) => (text ? technologiesIn(text) : [])))
}

export type Violation = { reason: 'number' | 'technology' | 'seniority'; term: string }

/** The first number or technology of `text` that the allowed sets don't have; null if none. */
export function findInvention(
  text: string,
  allowed: { numbers: Set<string>; technologies: Set<string> },
): Violation | null {
  const number = numbersIn(text).find((entry) => !allowed.numbers.has(entry.digits))
  if (number) return { reason: 'number', term: number.raw }
  const technology = technologiesIn(text).find((slug) => !allowed.technologies.has(slug))
  if (technology) return { reason: 'technology', term: skillName(technology) }
  return null
}

/**
 * A rewritten title may keep its seniority or drop it, never change it ("Desenvolvedor Pleno" →
 * "Senior Developer" is an invention; → "Software Developer" is not).
 */
export function seniorityChange(original: string, rewritten: string): Violation | null {
  const after = inferSeniority(rewritten)
  if (after === null || after === inferSeniority(original)) return null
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
 * than the highest one in `allowed` (junior and intern are never a promotion), or a lead/manager
 * role that isn't in `allowed`. Null when there is none.
 */
export function seniorityInvention(text: string, allowed: Set<Seniority>): Violation | null {
  const highest = Math.max(1, ...[...allowed].map((level) => RANK[level] ?? -1))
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
