import type { Env } from './config/env.js'
import { SupabaseTokenVerifier } from './infra/auth/supabase-token-verifier.js'
import type { TokenVerifier } from './infra/auth/token-verifier.js'
import { createSecretBox, parseMasterKey } from './infra/crypto/secret-box.js'
import { createHttpClient } from './infra/http/http-client.js'
import { createPrisma, type Prisma } from './infra/prisma.js'
import { AiConnectionsService } from './modules/ai/ai-connections.service.js'
import { CompanyBoardDirectory } from './modules/company-boards/company-board-directory.js'
import { CompanyBoardsService } from './modules/company-boards/company-boards.service.js'
import { UsersService } from './modules/identity/users.service.js'
import { IngestionRunner } from './modules/ingestion/ingestion-runner.js'
import { RetentionService } from './modules/ingestion/retention.service.js'
import { SearchRunsService } from './modules/ingestion/search-runs.service.js'
import { createCompanyBoardsAdapter } from './modules/job-sources/adapters/company-boards/company-boards.adapter.js'
import { createGithubIssuesAdapter } from './modules/job-sources/adapters/github-issues/github-issues.adapter.js'
import { createHimalayasAdapter } from './modules/job-sources/adapters/himalayas/himalayas.adapter.js'
import { createJobicyAdapter } from './modules/job-sources/adapters/jobicy/jobicy.adapter.js'
import { remotiveAdapter } from './modules/job-sources/adapters/remotive/remotive.adapter.js'
import { createSourceRegistry } from './modules/job-sources/core/registry.js'
import { JobsService } from './modules/jobs/jobs.service.js'
import { ProfileService } from './modules/profile/profile.service.js'
import { ResumesService } from './modules/resumes/resumes.service.js'
import { SearchesService } from './modules/searches/searches.service.js'
import { StorageService } from './modules/storage/storage.service.js'

export type Container = {
  env: Env
  prisma: Prisma
  tokenVerifier: TokenVerifier
  usersService: UsersService
  jobsService: JobsService
  searchesService: SearchesService
  searchRunsService: SearchRunsService
  ingestionRunner: IngestionRunner
  storageService: StorageService
  profileService: ProfileService
  companyBoardsService: CompanyBoardsService
  aiConnectionsService: AiConnectionsService
  resumesService: ResumesService
  dispose(): Promise<void>
}

/**
 * Composition root: the only place that instantiates services and wires their dependencies.
 * New modules add their services here; new job sources are added to the registry list.
 */
export function createContainer(env: Env): Container {
  const prisma = createPrisma(env.DATABASE_URL)
  // Order = order in the progress panel (the biggest source first).
  const registry = createSourceRegistry([
    createHimalayasAdapter({ apiKey: env.HIMALAYAS_API_KEY }),
    createCompanyBoardsAdapter({ directory: new CompanyBoardDirectory(prisma) }),
    remotiveAdapter,
    createJobicyAdapter(),
    createGithubIssuesAdapter({ token: env.GITHUB_TOKEN }),
  ])
  const usersService = new UsersService(prisma)
  const profileService = new ProfileService(prisma)
  const jobsService = new JobsService(prisma, {
    homeCountryOf: (sourceKey) =>
      registry.keys().includes(sourceKey) ? (registry.get(sourceKey).homeCountry ?? null) : null,
    blockedCompaniesOf: (userId) => profileService.blockedCompanies(userId),
    matchProfileOf: (userId) => profileService.matchProfile(userId),
  })
  const retentionPolicy = {
    maxPostingAgeDays: env.RETENTION_MAX_POSTING_AGE_DAYS,
    unseenDays: env.RETENTION_UNSEEN_DAYS,
    maxAgeDays: env.RETENTION_MAX_AGE_DAYS,
  }
  const retention = new RetentionService({ prisma, jobs: jobsService, policy: retentionPolicy })
  const searchesService = new SearchesService({ prisma, registry, jobs: jobsService })
  const http = createHttpClient()
  const companyBoardsService = new CompanyBoardsService({ prisma, http, searches: searchesService })
  const aiConnectionsService = new AiConnectionsService({
    prisma,
    http,
    secretBox: env.AI_KEYS_ENCRYPTION_KEY
      ? createSecretBox(parseMasterKey(env.AI_KEYS_ENCRYPTION_KEY))
      : null,
  })
  const ingestionRunner = new IngestionRunner({
    prisma,
    registry,
    http,
    jobs: jobsService,
    retention: retentionPolicy,
  })

  return {
    env,
    prisma,
    tokenVerifier: SupabaseTokenVerifier.forProject(env.SUPABASE_URL),
    usersService,
    jobsService,
    searchesService,
    searchRunsService: new SearchRunsService({
      prisma,
      registry,
      searches: searchesService,
      runner: ingestionRunner,
      retention,
      companyBoards: companyBoardsService,
      profile: profileService,
    }),
    companyBoardsService,
    aiConnectionsService,
    resumesService: new ResumesService({
      prisma,
      profile: profileService,
      users: usersService,
      jobs: jobsService,
      ai: aiConnectionsService,
    }),
    ingestionRunner,
    profileService,
    storageService: new StorageService({
      prisma,
      retention,
      limitBytes: env.DATABASE_SIZE_LIMIT_MB * 1024 * 1024,
    }),
    async dispose() {
      await prisma.$disconnect()
    },
  }
}
