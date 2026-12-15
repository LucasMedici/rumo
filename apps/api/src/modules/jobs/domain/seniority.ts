import type { Seniority } from '@rumo/contracts'

/** Ordered: the first match wins ("Senior Engineering Manager" → manager, "Staff" before "senior"). */
const RULES: [RegExp, Seniority][] = [
  [/\b(intern(ship)?|estagi[aá]ri[oa]|est[aá]gio|trainee)\b/i, 'intern'],
  [
    /\b(head of|director|diretor[a]?|vp|vice president|(engineering |tech |technical )?manager|gerente|coordenador[a]?)\b/i,
    'manager',
  ],
  [/\b(principal)\b/i, 'principal'],
  [/\b(staff|especialista)\b/i, 'staff'],
  [/\b(tech lead|technical lead|team lead|lead|l[ií]der t[eé]cnic[oa])\b/i, 'lead'],
  // "Semi Senior"/"SSR" (Spanish-speaking LATAM) is mid-level. Checked before "senior".
  [/\b(semi[- ]?s[eê]nior|ssr)\b/i, 'mid'],
  [/\b(senior|s[eê]nior|sr\.?)(?=\W|$)/i, 'senior'],
  // "PL" alone ("SOFTWARE ENGINEER GO PL"), never "PL/SQL".
  [/\b(mid[- ]?level|mid|pleno|intermediate|pl)\b(?!\s?\/\s?sql)/i, 'mid'],
  [
    /\b(junior|j[uú]nior|jr\.?|entry[- ]level|early[- ]career|graduate|new grad|associate)(?=\W|$)/i,
    'junior',
  ],
]

const SEMI_SENIOR = /\b(semi[- ]?s[eê]nior|ssr)\b/gi

/** The steps of the individual-contributor ladder (principal and staff count as one step). */
const LADDER: Partial<Record<Seniority, string>> = {
  junior: 'junior',
  mid: 'mid',
  senior: 'senior',
  staff: 'staff',
  principal: 'staff',
}

/**
 * Infers seniority from a job title; null when the title doesn't say, or when it lists several
 * levels of the ladder ("Engenheiro(a) de Software | Pleno, Sênior e Especialista", "Jr/Pl"): the
 * job is open to more than one level, and an unknown level passes every search filter.
 */
export function inferSeniority(title: string): Seniority | null {
  const steps = new Set<string>()
  // "Semi Senior" is one level (mid), not mid + senior.
  const rest = title.replace(SEMI_SENIOR, ' ')
  if (rest !== title) steps.add('mid')
  for (const [pattern, seniority] of RULES) {
    const step = LADDER[seniority]
    if (step && pattern.test(rest)) steps.add(step)
  }
  for (const [pattern, seniority] of RULES) {
    const range = steps.size > 1 && LADDER[seniority] !== undefined
    if (pattern.test(title)) return range ? null : seniority
  }
  return null
}
