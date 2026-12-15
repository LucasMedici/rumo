import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto'

/**
 * Encrypts secrets stored in the database (the users' AI API keys) with AES-256-GCM.
 *
 * `context` (e.g. "user-id:openai") is authenticated with the ciphertext: a sealed value copied
 * to another user's row or another provider doesn't open. Format: `v1.<iv>.<tag>.<ciphertext>`
 * (base64url), so the algorithm or the key can change later with a new version prefix.
 */
export type SecretBox = {
  seal(plain: string, context: string): string
  open(sealed: string, context: string): string
}

const VERSION = 'v1'
const KEY_BYTES = 32
const IV_BYTES = 12

export class SecretBoxError extends Error {
  override name = 'SecretBoxError'
}

/** The master key, base64 of 32 random bytes (`openssl rand -base64 32`). */
export function parseMasterKey(base64: string): Buffer {
  const key = Buffer.from(base64, 'base64')
  if (key.length !== KEY_BYTES) {
    throw new SecretBoxError(`The master key must be ${KEY_BYTES} bytes in base64`)
  }
  return key
}

export function createSecretBox(masterKey: Buffer): SecretBox {
  if (masterKey.length !== KEY_BYTES) throw new SecretBoxError('Invalid master key length')
  return {
    seal(plain, context) {
      const iv = randomBytes(IV_BYTES)
      const cipher = createCipheriv('aes-256-gcm', masterKey, iv)
      cipher.setAAD(Buffer.from(context, 'utf8'))
      const ciphertext = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()])
      const parts = [iv, cipher.getAuthTag(), ciphertext].map((part) => part.toString('base64url'))
      return [VERSION, ...parts].join('.')
    },
    open(sealed, context) {
      const [version, iv, tag, ciphertext] = sealed.split('.')
      if (version !== VERSION || !iv || !tag || ciphertext === undefined) {
        throw new SecretBoxError('Unknown secret format')
      }
      try {
        const decipher = createDecipheriv('aes-256-gcm', masterKey, Buffer.from(iv, 'base64url'))
        decipher.setAAD(Buffer.from(context, 'utf8'))
        decipher.setAuthTag(Buffer.from(tag, 'base64url'))
        const plain = Buffer.concat([
          decipher.update(Buffer.from(ciphertext, 'base64url')),
          decipher.final(),
        ])
        return plain.toString('utf8')
      } catch (error) {
        // Wrong master key, wrong context or tampered data: never say more than that.
        throw new SecretBoxError('The secret could not be opened', { cause: error })
      }
    },
  }
}
