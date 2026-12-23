import cors from '@fastify/cors'
import Fastify from 'fastify'
import {
  serializerCompiler,
  validatorCompiler,
  type ZodTypeProvider,
} from 'fastify-type-provider-zod'
import type { Container } from './container.js'
import { aiRoutes } from './modules/ai/ai.routes.js'
import { companyBoardsRoutes } from './modules/company-boards/company-boards.routes.js'
import { healthRoutes } from './modules/health/health.routes.js'
import { identityRoutes } from './modules/identity/identity.routes.js'
import { searchRunsRoutes } from './modules/ingestion/search-runs.routes.js'
import { jobsRoutes } from './modules/jobs/jobs.routes.js'
import { profileRoutes } from './modules/profile/profile.routes.js'
import { resumesRoutes } from './modules/resumes/resumes.routes.js'
import { searchesRoutes } from './modules/searches/searches.routes.js'
import { storageRoutes } from './modules/storage/storage.routes.js'
import { createRequireAuth } from './shared/auth.js'
import { errorHandler } from './shared/error-handler.js'
import { registerSecurity } from './shared/security.js'

/** Builds the Fastify app without listening, so tests can use `app.inject()`. */
export function buildApp(container: Container) {
  const { env, prisma } = container

  const app = Fastify({
    trustProxy: env.TRUST_PROXY,
    logger: {
      level: env.LOG_LEVEL,
      ...(env.NODE_ENV === 'development' && {
        transport: { target: 'pino-pretty', options: { translateTime: 'HH:MM:ss' } },
      }),
    },
  }).withTypeProvider<ZodTypeProvider>()

  app.setValidatorCompiler(validatorCompiler)
  app.setSerializerCompiler(serializerCompiler)
  app.setErrorHandler(errorHandler)
  app.setNotFoundHandler((request, reply) =>
    reply.status(404).send({
      error: { code: 'NOT_FOUND', message: `Route ${request.method} ${request.url} not found` },
    }),
  )

  app.register(cors, {
    origin: env.CORS_ORIGIN.split(',').map((origin) => origin.trim()),
    // @fastify/cors only allows GET/HEAD/POST by default; the web app also edits and deletes.
    methods: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE'],
  })
  registerSecurity(app, env)
  app.decorateRequest('auth', null)
  const requireAuth = createRequireAuth(container.tokenVerifier)

  app.register(healthRoutes({ prisma }))
  app.register(identityRoutes({ usersService: container.usersService, requireAuth }))
  app.register(
    jobsRoutes({
      jobsService: container.jobsService,
      usersService: container.usersService,
      requireAuth,
    }),
  )
  app.register(
    searchesRoutes({
      searchesService: container.searchesService,
      usersService: container.usersService,
      requireAuth,
    }),
  )
  app.register(searchRunsRoutes({ searchRunsService: container.searchRunsService, requireAuth }))

  app.register(
    profileRoutes({
      profileService: container.profileService,
      usersService: container.usersService,
      requireAuth,
    }),
  )
  app.register(
    companyBoardsRoutes({
      companyBoardsService: container.companyBoardsService,
      usersService: container.usersService,
      requireAuth,
    }),
  )
  app.register(storageRoutes({ storageService: container.storageService, requireAuth }))
  app.register(
    aiRoutes({
      aiConnectionsService: container.aiConnectionsService,
      usersService: container.usersService,
      requireAuth,
    }),
  )
  app.register(
    resumesRoutes({
      resumesService: container.resumesService,
      usersService: container.usersService,
      requireAuth,
    }),
  )

  app.addHook('onClose', () => container.dispose())

  return app
}

export type App = ReturnType<typeof buildApp>
