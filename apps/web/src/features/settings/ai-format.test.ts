import { describe, expect, it } from 'vitest'
import {
  aiErrorMessage,
  detectKeyPlatform,
  formatPriceInput,
  keyHintMessage,
  parsePrice,
} from './ai-format'

describe('detectKeyPlatform', () => {
  it('recognizes the platforms by the key prefix', () => {
    expect(detectKeyPlatform('sk-proj-abc123')).toBe('openai')
    expect(detectKeyPlatform('  sk-svcacct-abc')).toBe('openai')
    expect(detectKeyPlatform('sk-ant-api03-abc')).toBe('anthropic')
    expect(detectKeyPlatform('sk-or-v1-abc')).toBe('openrouter')
    expect(detectKeyPlatform('AIzaSyAbc')).toBe('google')
    expect(detectKeyPlatform('sk-abc123')).toBe('openai_or_deepseek')
    expect(detectKeyPlatform('abc')).toBeNull()
  })
})

describe('keyHintMessage', () => {
  it('blocks keys of platforms Rumo does not connect to yet', () => {
    expect(keyHintMessage('sk-ant-api03-abc')).toEqual({
      text: 'Parece uma chave da Anthropic. Por enquanto o Rumo conecta só com a OpenAI.',
      supported: false,
    })
    expect(keyHintMessage('sk-proj-abc')?.supported).toBe(true)
    expect(keyHintMessage('')).toBeNull()
  })
})

describe('aiErrorMessage', () => {
  it('translates the API error codes', () => {
    expect(aiErrorMessage(Object.assign(new Error('x'), { code: 'AI_KEY_REJECTED' }))).toMatch(
      /recusou a chave/,
    )
    expect(aiErrorMessage(Object.assign(new Error('x'), { code: 'RATE_LIMITED' }))).toMatch(
      /Espere um minuto/,
    )
    expect(aiErrorMessage(new Error('network'))).toMatch(/Tente novamente/)
  })
})

describe('parsePrice', () => {
  it('accepts decimal commas and dots, with or without the currency', () => {
    expect(parsePrice('0,10')).toBe(0.1)
    expect(parsePrice('0.5')).toBe(0.5)
    expect(parsePrice('US$ 1,25')).toBe(1.25)
    expect(parsePrice('2')).toBe(2)
  })

  it('treats an empty field as "no price" and rejects anything else', () => {
    expect(parsePrice('  ')).toBeNull()
    expect(parsePrice('abc')).toBeUndefined()
    expect(parsePrice('-1')).toBeUndefined()
    expect(parsePrice('1.000,50')).toBeUndefined()
    expect(parsePrice('5000')).toBeUndefined()
  })

  it('round-trips with the field format', () => {
    expect(formatPriceInput(0.1)).toBe('0,1')
    expect(formatPriceInput(null)).toBe('')
    expect(parsePrice(formatPriceInput(1.25))).toBe(1.25)
  })
})
