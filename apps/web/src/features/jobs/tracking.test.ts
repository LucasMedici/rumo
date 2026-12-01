import { describe, expect, it } from 'vitest'
import { describeEvent, formatDate } from './tracking'

describe('describeEvent', () => {
  it('describes how the job entered the list', () => {
    expect(describeEvent({ fromStatus: null, toStatus: 'saved' })).toBe('Entrou em Minhas vagas')
    expect(describeEvent({ fromStatus: null, toStatus: 'applied' })).toBe(
      'Entrou em Minhas vagas como “Candidatei”',
    )
  })

  it('names the new status of a change', () => {
    expect(describeEvent({ fromStatus: 'applied', toStatus: 'interviewing' })).toBe('Em entrevista')
    expect(describeEvent({ fromStatus: 'interviewing', toStatus: 'rejected' })).toBe('Não avançou')
  })
})

describe('formatDate', () => {
  it('formats as dd/mm/yyyy', () => {
    expect(formatDate('2026-12-03T15:00:00.000Z')).toBe('03/12/2026')
  })
})
