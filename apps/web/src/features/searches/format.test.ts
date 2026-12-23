import type { IngestionRun, SearchBatch } from '@rumo/contracts'
import { describe, expect, it } from 'vitest'
import { batchProgress, batchTotals, describeCriteria, describeRun, parseList } from './format'

const NOW = new Date('2026-11-29T15:00:00')

const run = (overrides: Partial<IngestionRun>): IngestionRun => ({
  id: '019abc12-0000-7000-8000-000000000001',
  sourceKey: 'github-issues',
  sourceName: 'GitHub',
  status: 'running',
  stage: null,
  processed: 0,
  startedAt: NOW.toISOString(),
  finishedAt: null,
  nextRunAt: null,
  stats: { fetched: 0, created: 0, updated: 0, unchanged: 0, failed: 0, skipped: 0, filtered: 0 },
  error: null,
  ...overrides,
})

const batch = (runs: IngestionRun[], status: SearchBatch['status'] = 'running'): SearchBatch => ({
  id: '019abc12-0000-7000-8000-00000000ba7c',
  status,
  searchIds: [],
  startedAt: NOW.toISOString(),
  finishedAt: null,
  runs,
})

describe('describeCriteria', () => {
  it('summarizes terms, seniority, location and work mode', () => {
    expect(
      describeCriteria({
        includeTerms: ['node', 'typescript'],
        excludeTerms: ['júnior'],
        seniorities: ['mid', 'senior'],
        locations: ['brazil', 'remote_international'],
        workModes: [],
      }),
    ).toBe('node, typescript · Pleno, Sênior · Brasil ou Remoto internacional')
  })

  it('shortens long term lists and says when any title is accepted', () => {
    expect(
      describeCriteria({
        includeTerms: ['a', 'b', 'c', 'd', 'e', 'f'],
        excludeTerms: [],
        seniorities: [],
        locations: [],
        workModes: [],
      }),
    ).toBe('a, b, c, d +2')
    expect(
      describeCriteria({
        includeTerms: [],
        excludeTerms: [],
        seniorities: [],
        locations: [],
        workModes: ['remote'],
      }),
    ).toBe('Qualquer cargo · Remoto')
  })
})

describe('parseList', () => {
  it('splits by comma or line, trims and drops duplicates', () => {
    expect(parseList('node, Node.js,\n typescript ,node,')).toEqual([
      'node',
      'Node.js',
      'typescript',
    ])
  })
})

describe('describeRun', () => {
  it('describes each state of a source', () => {
    expect(describeRun(run({}), NOW)).toBe('Na fila')
    expect(describeRun(run({ stage: 'backend-br/vagas · página 2' }), NOW)).toBe(
      'backend-br/vagas · página 2',
    )
    expect(describeRun(run({ stage: 'backend-br/vagas', processed: 150 }), NOW)).toBe(
      'backend-br/vagas · 150 vagas analisadas',
    )
    expect(
      describeRun(
        run({ status: 'skipped', nextRunAt: new Date('2026-11-29T21:10:00').toISOString() }),
        NOW,
      ),
    ).toBe('Limite da fonte: disponível hoje às 21:10')
    expect(
      describeRun(
        run({ status: 'succeeded', stats: { ...run({}).stats, fetched: 17, created: 3 } }),
        NOW,
      ),
    ).toBe('3 novas · 17 vagas analisadas')
    expect(describeRun(run({ status: 'succeeded' }), NOW)).toBe('nenhuma nova · 0 vagas analisadas')
  })

  it('tells a source that failed from one that failed midway', () => {
    const stats = run({}).stats
    expect(describeRun(run({ status: 'failed' }), NOW)).toContain('Não foi possível buscar')
    expect(
      describeRun(run({ status: 'failed', stats: { ...stats, fetched: 2, failed: 2 } }), NOW),
    ).toContain('Não foi possível buscar')
    expect(
      describeRun(run({ status: 'failed', stats: { ...stats, fetched: 17, created: 3 } }), NOW),
    ).toBe('Buscou só uma parte: 3 novas · 17 vagas analisadas')
  })
})

describe('batchProgress / batchTotals', () => {
  it('counts finished sources and a bit of the current one', () => {
    const progress = batchProgress(
      batch([run({ status: 'succeeded' }), run({ stage: 'Conectando…' }), run({})]),
    )
    expect(progress).toBeCloseTo(1.35 / 3)
    expect(batchProgress(batch([run({})], 'finished'))).toBe(1)
  })

  it('adds up the new and analyzed jobs', () => {
    const stats = run({}).stats
    const totals = batchTotals(
      batch([
        run({ status: 'succeeded', stats: { ...stats, created: 2, fetched: 10, filtered: 5 } }),
        run({ status: 'failed', stats: { ...stats, fetched: 3 } }),
      ]),
    )
    expect(totals).toEqual({ created: 2, fetched: 13, filtered: 5, done: 2, total: 2, failed: 1 })
  })
})
