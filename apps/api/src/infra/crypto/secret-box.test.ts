import { randomBytes } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { createSecretBox, parseMasterKey, SecretBoxError } from './secret-box.js'

const box = createSecretBox(randomBytes(32))
const SECRET = 'sk-proj-abcdefghijklmnopqrstuvwxyz0123456789'

describe('secret box', () => {
  it('opens what it sealed, without the secret appearing in the sealed text', () => {
    const sealed = box.seal(SECRET, 'user-1:openai')
    expect(sealed).toMatch(/^v1\./)
    expect(sealed).not.toContain('sk-proj')
    expect(box.open(sealed, 'user-1:openai')).toBe(SECRET)
  })

  it('uses a new IV every time (the same secret never looks the same)', () => {
    expect(box.seal(SECRET, 'ctx')).not.toBe(box.seal(SECRET, 'ctx'))
  })

  it('refuses another context: a value copied to another user does not open', () => {
    const sealed = box.seal(SECRET, 'user-1:openai')
    expect(() => box.open(sealed, 'user-2:openai')).toThrow(SecretBoxError)
  })

  it('refuses another master key and tampered data', () => {
    const sealed = box.seal(SECRET, 'ctx')
    expect(() => createSecretBox(randomBytes(32)).open(sealed, 'ctx')).toThrow(SecretBoxError)
    const [version, iv, tag, data = ''] = sealed.split('.')
    // Looks at the letter it replaces, so the text always changes.
    const flipped = `${data.startsWith('A') ? 'B' : 'A'}${data.slice(1)}`
    expect(() => box.open([version, iv, tag, flipped].join('.'), 'ctx')).toThrow(SecretBoxError)
    expect(() => box.open('v0.a.b.c', 'ctx')).toThrow(SecretBoxError)
  })

  it('accepts only a 32-byte master key in base64', () => {
    expect(parseMasterKey(randomBytes(32).toString('base64'))).toHaveLength(32)
    expect(() => parseMasterKey(randomBytes(16).toString('base64'))).toThrow(SecretBoxError)
  })
})
