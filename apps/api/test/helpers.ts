import { buildApp } from '../src/app.js'
import type { Env } from '../src/config/env.js'
import type { Container } from '../src/container.js'
import { InvalidTokenError, type TokenVerifier } from '../src/infra/auth/token-verifier.js'
import type { HttpClient, JsonPoster } from '../src/infra/http/http-client.js'
import type { Prisma } from '../src/infra/prisma.js'
import { AiConnectionsService } from '../src/modules/ai/ai-connections.service.js'
import { CompanyBoardsService } from '../src/modules/company-boards/company-boards.service.js'
import { UsersService } from '../src/modules/identity/users.service.js'
import { IngestionRunner } from '../src/modules/ingestion/ingestion-runner.js'
import { RetentionService } from '../src/modules/ingestion/retention.service.js'
import { SearchRunsService } from '../src/modules/ingestion/search-runs.service.js'
import { createSourceRegistry } from '../src/modules/job-sources/core/registry.js'
import { JobsService } from '../src/modules/jobs/jobs.service.js'
import { ProfileService } from '../src/modules/profile/profile.service.js'
import { ResumesService } from '../src/modules/resumes/resumes.service.js'
import { SearchesService } from '../src/modules/searches/searches.service.js'
import { StorageService } from '../src/modules/storage/storage.service.js'

export const testEnv: Env = {
  NODE_ENV: 'test',
  HOST: '127.0.0.1',
  PORT: 0,
  LOG_LEVEL: 'silent',
  CORS_ORIGIN: 'http://localhost:3000',
  DATABASE_URL: 'postgresql://user:pass@localhost:5432/test',
  SUPABASE_URL: 'https://test-project.supabase.co',
  RATE_LIMIT_MAX: 1000,
  TRUST_PROXY: false,
  GITHUB_TOKEN: undefined,
  HIMALAYAS_API_KEY: undefined,
  RETENTION_MAX_POSTING_AGE_DAYS: 30,
  RETENTION_UNSEEN_DAYS: 30,
  RETENTION_MAX_AGE_DAYS: 60,
  DATABASE_SIZE_LIMIT_MB: 500,
  AI_KEYS_ENCRYPTION_KEY: undefined,
}

/** Verifier that rejects every token unless a test provides one. */
export const rejectingVerifier: TokenVerifier = {
  verify: async () => {
    throw new InvalidTokenError('test verifier rejects all tokens')
  },
}

type TestOverrides = {
  env?: Partial<Env>
  prisma?: Partial<Prisma>
  tokenVerifier?: TokenVerifier
  jobsService?: JobsService
  usersService?: UsersService
  searchesService?: SearchesService
  searchRunsService?: SearchRunsService
  storageService?: StorageService
  profileService?: ProfileService
  companyBoardsService?: CompanyBoardsService
  aiConnectionsService?: AiConnectionsService
  resumesService?: ResumesService
}

/** Builds the app with fakes, for HTTP tests that must not touch the database or the network. */
export function buildTestApp({
  env = {},
  prisma = {},
  tokenVerifier = rejectingVerifier,
  jobsService,
  usersService,
  searchesService,
  searchRunsService,
  storageService,
  profileService,
  companyBoardsService,
  aiConnectionsService,
  resumesService,
}: TestOverrides = {}) {
  const fakePrisma = prisma as Prisma
  const jobs = jobsService ?? new JobsService(fakePrisma)
  const registry = createSourceRegistry([])
  const offline = async () => {
    throw new Error('network access is not allowed in tests')
  }
  const noNetwork: HttpClient & JsonPoster = { getJson: offline, postJson: offline }
  const runner = new IngestionRunner({ prisma: fakePrisma, registry, http: noNetwork, jobs })
  const searches = searchesService ?? new SearchesService({ prisma: fakePrisma, registry, jobs })
  const ai =
    aiConnectionsService ??
    new AiConnectionsService({ prisma: fakePrisma, http: noNetwork, secretBox: null })
  const container: Container = {
    env: { ...testEnv, ...env },
    prisma: fakePrisma,
    tokenVerifier,
    usersService: usersService ?? new UsersService(fakePrisma),
    jobsService: jobs,
    searchesService: searches,
    searchRunsService:
      searchRunsService ??
      new SearchRunsService({ prisma: fakePrisma, registry, searches, runner }),
    ingestionRunner: runner,
    profileService: profileService ?? new ProfileService(fakePrisma),
    companyBoardsService:
      companyBoardsService ??
      new CompanyBoardsService({ prisma: fakePrisma, http: noNetwork, searches }),
    aiConnectionsService: ai,
    resumesService:
      resumesService ??
      new ResumesService({
        prisma: fakePrisma,
        profile: new ProfileService(fakePrisma),
        users: new UsersService(fakePrisma),
        jobs,
        ai,
      }),
    storageService:
      storageService ??
      new StorageService({
        prisma: fakePrisma,
        retention: new RetentionService({
          prisma: fakePrisma,
          jobs,
          policy: { maxPostingAgeDays: 30, unseenDays: 30, maxAgeDays: 60 },
        }),
        limitBytes: 500 * 1024 * 1024,
      }),
    dispose: async () => {},
  }
  return buildApp(container)
}
