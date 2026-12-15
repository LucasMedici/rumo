import { describe, expect, it } from 'vitest'
import { keyHint } from './key-hint.js'

describe('keyHint', () => {
  it('keeps the platform prefix and the last 4 characters only', () => {
    expect(keyHint('sk-proj-AbCdEfGhIjKlMnOpQrStUvWxYz0123a1b2')).toBe('sk-proj-…a1b2')
    expect(keyHint('sk-AbCdEfGhIjKlMnOpQrStUvWxYz0123a1b2')).toBe('sk-…a1b2')
    expect(keyHint('AIzaSyAbCdEfGhIjKlMnOpQrStUvWxYz0123a1b2')).toBe('AIz…a1b2')
  })

  it('never shows the middle of the key', () => {
    const key = 'sk-proj-SECRETPARTSECRETPARTSECRETPART9z8y'
    expect(keyHint(key)).not.toContain('SECRET')
    expect(keyHint('sk-Secret-PARTSECRETPARTSECRETPART9z8y')).toBe('sk-…9z8y')
  })
})
