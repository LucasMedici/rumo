import { type SkillSlug, skillCatalog } from '@rumo/contracts'

const normalize = (text: string) =>
  text
    .normalize('NFKD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9#+]+/g, ' ')
    .trim()

/**
 * Technologies whose name or alias contains what was typed ("post" → PostgreSQL, "k8s" →
 * Kubernetes), leaving out those already chosen. Names that start with it come first.
 */
export function searchSkills(
  query: string,
  exclude: ReadonlySet<string>,
  limit = 8,
): { slug: SkillSlug; name: string }[] {
  const typed = normalize(query)
  if (!typed) return []
  return skillCatalog
    .filter((skill) => !exclude.has(skill.slug))
    .map((skill) => {
      const name = normalize(skill.name)
      const terms = [name, ...skill.aliases.map(normalize)]
      const rank = name.startsWith(typed) ? 0 : terms.some((term) => term.includes(typed)) ? 1 : -1
      return { slug: skill.slug, name: skill.name, rank }
    })
    .filter((skill) => skill.rank >= 0)
    .sort((a, b) => a.rank - b.rank || a.name.localeCompare(b.name))
    .slice(0, limit)
    .map(({ slug, name }) => ({ slug, name }))
}
