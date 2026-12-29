import {
  generateResumeSchema,
  listResumesQuerySchema,
  resumeCheckSchema,
  resumeIdParamsSchema,
  resumeListResponseSchema,
  resumeSchema,
  updateResumeSchema,
} from '@rumo/contracts'
import type { preValidationAsyncHookHandler } from 'fastify'
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod'
import { getAuth } from '../../shared/auth.js'
import type { UsersService } from '../identity/users.service.js'
import type { ResumesService } from './resumes.service.js'

type Deps = {
  resumesService: Pick<
    ResumesService,
    'generate' | 'list' | 'get' | 'update' | 'restore' | 'check' | 'finalize' | 'pdf' | 'remove'
  >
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

    app.patch(
      '/resumes/:id',
      {
        schema: {
          params: resumeIdParamsSchema,
          body: updateResumeSchema,
          response: { 200: resumeSchema },
        },
      },
      async (request) =>
        resumesService.update(getAuth(request).userId, request.params.id, request.body),
    )

    app.post(
      '/resumes/:id/restore',
      { schema: { params: resumeIdParamsSchema, response: { 200: resumeSchema } } },
      async (request) => resumesService.restore(getAuth(request).userId, request.params.id),
    )

    app.get(
      '/resumes/:id/check',
      { schema: { params: resumeIdParamsSchema, response: { 200: resumeCheckSchema } } },
      async (request) => resumesService.check(getAuth(request).userId, request.params.id),
    )

    app.post(
      '/resumes/:id/finalize',
      { schema: { params: resumeIdParamsSchema, response: { 200: resumeSchema } } },
      async (request) => resumesService.finalize(getAuth(request).userId, request.params.id),
    )

    app.get(
      '/resumes/:id/pdf',
      {
        // Drawing a PDF costs more CPU than the other routes.
        config: { rateLimit: { max: 30, timeWindow: '1 minute' } },
        schema: { params: resumeIdParamsSchema },
      },
      async (request, reply) => {
        const pdf = await resumesService.pdf(getAuth(request).userId, request.params.id)
        return reply
          .type('application/pdf')
          .header('Content-Disposition', 'attachment; filename="resume.pdf"')
          .header('Cache-Control', 'private, no-store')
          .send(pdf)
      },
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
