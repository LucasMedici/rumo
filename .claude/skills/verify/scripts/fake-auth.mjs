/** The few Supabase Auth endpoints Rumo uses, in memory, signing real ES256 tokens. */
import { createHash, generateKeyPairSync, randomUUID, sign } from 'node:crypto'
import { createServer } from 'node:http'

export const PASSWORD = 'verify-password-123'
export const USERS = {
  ana: { id: randomUUID(), email: 'ana.verify@example.com', name: 'Ana Verify' },
  bia: { id: randomUUID(), email: 'bia.verify@example.com', name: 'Bia Verify' },
}

const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' })
const kid = randomUUID()
const base64url = (value) => Buffer.from(JSON.stringify(value)).toString('base64url')

function session(issuer, user) {
  const now = Math.floor(Date.now() / 1000)
  const claims = {
    iss: issuer,
    aud: 'authenticated',
    sub: user.id,
    email: user.email,
    role: 'authenticated',
    session_id: randomUUID(),
    user_metadata: { full_name: user.name },
    iat: now,
    exp: now + 3600,
  }
  const body = `${base64url({ alg: 'ES256', typ: 'JWT', kid })}.${base64url(claims)}`
  const signature = sign('sha256', Buffer.from(body), {
    key: privateKey,
    dsaEncoding: 'ieee-p1363',
  })
  return {
    access_token: `${body}.${signature.toString('base64url')}`,
    token_type: 'bearer',
    expires_in: 3600,
    expires_at: now + 3600,
    refresh_token: createHash('sha256').update(randomUUID()).digest('hex').slice(0, 20),
    user: {
      id: user.id,
      aud: 'authenticated',
      role: 'authenticated',
      email: user.email,
      user_metadata: { full_name: user.name },
      app_metadata: { provider: 'email' },
      created_at: new Date().toISOString(),
    },
  }
}

export function startFakeAuth(port) {
  const issuer = `http://localhost:${port}/auth/v1`
  const server = createServer(async (request, response) => {
    const { pathname } = new URL(request.url, issuer)
    const reply = (status, body) => {
      response.writeHead(status, {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': '*',
      })
      response.end(body === undefined ? undefined : JSON.stringify(body))
    }
    if (request.method === 'OPTIONS') return reply(204)
    if (pathname.endsWith('/.well-known/jwks.json')) {
      const jwk = { ...publicKey.export({ format: 'jwk' }), kid, alg: 'ES256', use: 'sig' }
      return reply(200, { keys: [{ ...jwk, key_ops: ['verify'] }] })
    }
    if (pathname.endsWith('/logout')) return reply(204)
    if (pathname.endsWith('/token')) {
      let raw = ''
      for await (const chunk of request) raw += chunk
      const { email, password } = JSON.parse(raw || '{}')
      const user = Object.values(USERS).find((entry) => entry.email === email)
      if (user && password === PASSWORD) return reply(200, session(issuer, user))
      return reply(400, { error_code: 'invalid_credentials', msg: 'Invalid login credentials' })
    }
    return reply(404, { error_code: 'not_found', msg: `verify: ${pathname} is not simulated` })
  })
  return new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(port, '127.0.0.1', () => resolve(server))
  })
}
