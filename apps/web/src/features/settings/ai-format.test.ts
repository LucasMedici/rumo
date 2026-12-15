import { describe, expect, it } from 'vitest'
import { aiErrorMessage, detectKeyPlatform, keyHintMessage } from './ai-format'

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
