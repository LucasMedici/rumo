/**
 * Brings up a disposable Rumo (temporary Postgres, fake sign-in, no internet for the API), drives
 * it like a user and takes everything down. Never reads apps/api/.env: the real database, the real
 * accounts and OpenAI are out of reach.
 */
import { spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import {
  createWriteStream,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { createRequire } from 'node:module'
import { createServer } from 'node:net'
import { homedir, tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { PASSWORD, startFakeAuth, USERS } from './fake-auth.mjs'
import { runFlow } from './flow.mjs'

const ROOT = resolve(import.meta.dirname, '../../../..')
const HOME = join(homedir(), '.cache/rumo-verify')
const OUT = join(HOME, 'last-run')
const PORTS = { web: 3100, api: 3433, auth: 3434, db: 3435 }
const url = (name) => `http://localhost:${PORTS[name]}`

const fromDeps = createRequire(join(HOME, 'deps/package.json'))
const load = async (name) => {
  const module = await import(pathToFileURL(fromDeps.resolve(name)).href)
  return module.default ?? module
}

const temp = mkdtempSync(join(tmpdir(), 'rumo-verify-'))
const children = []
const cleanups = []
let stopping = false

async function stop() {
  if (stopping) return
  stopping = true
  // Each server leads its own process group, so only what this script started is stopped.
  for (const child of children) {
    try {
      process.kill(-child.pid, 'SIGTERM')
    } catch {
      // already gone
    }
  }
  for (const cleanup of cleanups.reverse()) await cleanup().catch(() => undefined)
  rmSync(temp, { recursive: true, force: true })
}
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => void stop().then(() => process.exit(130)))
}

function assertFree(port) {
  return new Promise((done, fail) => {
    const probe = createServer()
    probe.once('error', () => fail(new Error(`a porta ${port} está em uso`)))
    probe.listen(port, '127.0.0.1', () => probe.close(done))
  })
}

/** Only PATH/HOME and what is given here: no variable of the real environment gets through. */
function start(name, cwd, command, args, env) {
  const child = spawn(command, args, {
    cwd: join(ROOT, cwd),
    detached: true,
    env: { PATH: process.env.PATH, HOME: process.env.HOME, NEXT_TELEMETRY_DISABLED: '1', ...env },
  })
  const log = createWriteStream(join(OUT, `${name}.log`))
  child.stdout.pipe(log)
  child.stderr.pipe(log)
  return child
}

const finished = (child) => new Promise((done) => child.once('close', done))

async function waitFor(name, address, child) {
  const deadline = Date.now() + 60_000
  while (Date.now() < deadline) {
    if (child.exitCode !== null) break
    const response = await fetch(address).catch(() => null)
    if (response?.ok) return
    await new Promise((done) => setTimeout(done, 200))
  }
  throw new Error(`${name} não subiu: veja ${join(OUT, `${name}.log`)}`)
}

async function startStack() {
  await Promise.all(Object.values(PORTS).map(assertFree))

  const EmbeddedPostgres = await load('embedded-postgres')
  const password = randomBytes(12).toString('hex')
  const db = new EmbeddedPostgres({
    // Like Supabase. Prisma's adapter assumes UTC: another timezone shifts the dates.
    postgresFlags: ['-c', 'timezone=UTC'],
    databaseDir: join(temp, 'db'),
    user: 'postgres',
    password,
    port: PORTS.db,
    persistent: false,
    onLog: () => undefined,
    onError: () => undefined,
  })
  await db.initialise()
  cleanups.push(() => db.stop())
  await db.start()
  const client = db.getPgClient()
  await client.connect()
  await client.query('CREATE ROLE anon; CREATE ROLE authenticated;') // exist in Supabase
  await client.end()

  const auth = await startFakeAuth(PORTS.auth)
  cleanups.push(async () => {
    auth.closeAllConnections()
    auth.close()
  })

  // The app's own prisma.config.ts demands Supabase's certificate; this one is for the local copy.
  const databaseUrl = `postgresql://postgres:${password}@127.0.0.1:${PORTS.db}/postgres`
  const prismaConfig = join(temp, 'prisma.config.mjs')
  writeFileSync(
    prismaConfig,
    `export default ${JSON.stringify({
      schema: join(ROOT, 'apps/api/prisma/schema.prisma'),
      migrations: { path: join(ROOT, 'apps/api/prisma/migrations') },
      datasource: { url: `${databaseUrl}?schema=rumo` },
    })}`,
  )
  const web = start('web', 'apps/web', 'node_modules/.bin/next', ['dev', '-p', `${PORTS.web}`], {
    NEXT_PUBLIC_API_URL: url('api'),
    NEXT_PUBLIC_SITE_URL: url('web'),
    NEXT_PUBLIC_SUPABASE_URL: url('auth'),
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_verify',
  })
  children.push(web)

  const migrate = start(
    'migrate',
    'apps/api',
    'node_modules/.bin/prisma',
    ['migrate', 'deploy', '--config', prismaConfig],
    {},
  )
  if ((await finished(migrate)) !== 0) {
    throw new Error(`as migrations falharam num banco vazio: veja ${join(OUT, 'migrate.log')}`)
  }

  const api = start(
    'api',
    'apps/api',
    'node_modules/.bin/tsx',
    ['--import', pathToFileURL(join(import.meta.dirname, 'offline.mjs')).href, 'src/server.ts'],
    {
      NODE_ENV: 'production',
      HOST: '127.0.0.1',
      PORT: `${PORTS.api}`,
      LOG_LEVEL: 'warn',
      CORS_ORIGIN: url('web'),
      DATABASE_URL: `${databaseUrl}?sslmode=disable`,
      SUPABASE_URL: url('auth'),
      AI_KEYS_ENCRYPTION_KEY: randomBytes(32).toString('base64'),
      RATE_LIMIT_MAX: '1000', // the robot clicks much faster than a person
    },
  )
  children.push(api)
  await Promise.all([
    waitFor('api', `${url('api')}/health`, api),
    waitFor('web', `${url('web')}/login`, web),
  ])
}

mkdirSync(OUT, { recursive: true })
// Images from an earlier run would look like results of this one.
for (const file of readdirSync(OUT)) if (file.endsWith('.png')) rmSync(join(OUT, file))
let failed = 1
try {
  const started = Date.now()
  await startStack()
  console.log(`Ambiente isolado no ar em ${Math.round((Date.now() - started) / 1000)}s\n`)
  const { chromium } = await load('playwright-core')
  failed = await runFlow({
    chromium,
    web: url('web'),
    api: url('api'),
    users: USERS,
    password: PASSWORD,
    out: OUT,
    apiLog: () => readFileSync(join(OUT, 'api.log'), 'utf8'),
  })
} catch (error) {
  console.error(`FALHOU  ${error instanceof Error ? error.message : error}`)
} finally {
  await stop()
}
process.exitCode = failed ? 1 : 0
setTimeout(() => process.exit(), 5_000).unref()
