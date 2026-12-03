import { describe, expect, it } from 'vitest'
import { searchSkills } from './skill-search'

const names = (query: string, exclude: string[] = []) =>
  searchSkills(query, new Set(exclude)).map((skill) => skill.name)

describe('searchSkills', () => {
  it('finds by name or alias, names that start with the text first', () => {
    expect(names('post')[0]).toBe('PostgreSQL')
    expect(names('k8s')).toEqual(['Kubernetes'])
    expect(names('NODE')).toContain('Node.js')
  })

  it('leaves out technologies already chosen', () => {
    expect(names('node', ['nodejs'])).not.toContain('Node.js')
  })

  it('returns nothing for an empty query', () => {
    expect(names('  ')).toEqual([])
  })
})
