import { type SkillSlug, skillCatalog } from '@rumo/contracts'
import { words } from './words.js'

type CompiledSkill = { slug: SkillSlug; aliases: string[][]; titleAliases: string[][] }

/** Aliases split into words once (a run extracts technologies from hundreds of jobs). */
const compiled: CompiledSkill[] = skillCatalog.map((skill) => ({
  slug: skill.slug,
  aliases: skill.aliases.map(words).filter((alias) => alias.length > 0),
  titleAliases: ('titleAliases' in skill ? skill.titleAliases : [])
    .map(words)
    .filter((alias) => alias.length > 0),
}))

/**
 * Where a term occurs in a text (start positions), tolerant like the search criteria: the
 * same words in sequence, or written together ("node js" = "nodejs" = "Node.js").
 */
function occurrences(text: string[], term: string[]): number[] {
  const compact = term.join('')
  const found: number[] = []
  for (let start = 0; start < text.length; start++) {
    const sequence = term.every((word, offset) => text[start + offset] === word)
    const together = text[start] === compact || `${text[start]}${text[start + 1] ?? ''}` === compact
    if (sequence || together) found.push(start)
  }
  return found
}

/**
 * Technologies a job asks for, from its title and description (whole words, accents and case
 * ignored). Order: those in the title first, then by how often the description mentions them.
 * Title-only aliases ("Go", ".NET") are too common as plain words: trusted only in the title and
 * never when followed by "to" ("Go-to-market").
 */
export function extractSkills(title: string, description: string): SkillSlug[] {
  const titleWords = words(title)
  const bodyWords = words(description)

  const found: { slug: SkillSlug; inTitle: boolean; mentions: number; order: number }[] = []
  compiled.forEach((skill, order) => {
    const inTitle =
      skill.aliases.some((alias) => occurrences(titleWords, alias).length > 0) ||
      skill.titleAliases.some((alias) =>
        occurrences(titleWords, alias).some((start) => titleWords[start + alias.length] !== 'to'),
      )
    const mentions = skill.aliases.reduce(
      (total, alias) => total + occurrences(bodyWords, alias).length,
      0,
    )
    if (inTitle || mentions > 0) found.push({ slug: skill.slug, inTitle, mentions, order })
  })

  return found
    .sort(
      (a, b) =>
        Number(b.inTitle) - Number(a.inTitle) || b.mentions - a.mentions || a.order - b.order,
    )
    .map((skill) => skill.slug)
}
