import {
  generateResumeSchema,
  listResumesQuerySchema,
  resumeIdParamsSchema,
  resumeListResponseSchema,
  resumeSchema,
} from '@rumo/contracts'
import type { preValidationAsyncHookHandler } from 'fastify'
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod'
import { getAuth } from '../../shared/auth.js'
import type { UsersService } from '../identity/users.service.js'
import type { ResumesService } from './resumes.service.js'

type Deps = {
  resumesService: Pick<ResumesService, 'generate' | 'list' | 'get' | 'remove'>
  usersService: Pick<UsersService, 'syncFromIdentity'>
  requireAuth: preValidationAsyncHookHandler
}

export const resumesRoutes =
  ({ resumesService, usersService, requireAuth }: Deps): FastifyPluginAsyncZod =>
  async (app) => {
    // preValidation: after the rate limit (onRequest) and before body/params validation.
    app.addHook('preValidation', requireAuth)

    app.post(
      '/resumes',
      {
        // Each call is charged to the user's AI account: a tight limit guards against loops.
        config: { rateLimit: { max: 10, timeWindow: '1 minute' } },
        schema: { body: generateResumeSchema, response: { 201: resumeSchema } },
      },
      async (request, reply) => {
        const auth = getAuth(request)
        await usersService.syncFromIdentity(auth) // the resume references the local user row
        const resume = await resumesService.generate(auth.userId, request.body)
        return reply.status(201).send(resume)
      },
    )

    app.get(
      '/resumes',
      {
        schema: {
          querystring: listResumesQuerySchema,
          response: { 200: resumeListResponseSchema },
        },
      },
      async (request) => resumesService.list(getAuth(request).userId, request.query),
    )

    app.get(
      '/resumes/:id',
      { schema: { params: resumeIdParamsSchema, response: { 200: resumeSchema } } },
      async (request) => resumesService.get(getAuth(request).userId, request.params.id),
    )

    app.delete(
      '/resumes/:id',
      { schema: { params: resumeIdParamsSchema } },
      async (request, reply) => {
        await resumesService.remove(getAuth(request).userId, request.params.id)
        return reply.status(204).send()
      },
    )
  }
