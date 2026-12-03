import { describe, expect, it } from 'vitest'
import { skillCatalog, skillName } from './skills.ts'

describe('skillCatalog', () => {
  it('has unique slugs', () => {
    const slugs = skillCatalog.map((skill) => skill.slug)
    expect(new Set(slugs).size).toBe(slugs.length)
  })

  it('never gives the same alias to two technologies', () => {
    const owners = new Map<string, string>()
    for (const skill of skillCatalog) {
      const aliases = [...skill.aliases, ...('titleAliases' in skill ? skill.titleAliases : [])]
      for (const alias of aliases) {
        const key = alias.toLowerCase()
        expect(
          owners.get(key),
          `"${alias}" in ${skill.slug} and ${owners.get(key)}`,
        ).toBeUndefined()
        owners.set(key, skill.slug)
      }
    }
  })

  it('gives every technology at least one alias', () => {
    for (const skill of skillCatalog) expect(skill.aliases.length).toBeGreaterThan(0)
  })
})

describe('skillName', () => {
  it('returns the display name, or the slug when unknown', () => {
    expect(skillName('nodejs')).toBe('Node.js')
    expect(skillName('cobol')).toBe('cobol')
  })
})
