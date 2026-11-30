import {
  createSearchSchema,
  searchIdParamsSchema,
  searchListResponseSchema,
  searchSchema,
  updateSearchSchema,
} from '@rumo/contracts'
import type { preValidationAsyncHookHandler } from 'fastify'
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod'
import { getAuth } from '../../shared/auth.js'
import type { UsersService } from '../identity/users.service.js'
import type { SearchesService } from './searches.service.js'

type Deps = {
  searchesService: Pick<SearchesService, 'list' | 'get' | 'create' | 'update' | 'remove'>
  usersService: Pick<UsersService, 'syncFromIdentity'>
  requireAuth: preValidationAsyncHookHandler
}

export const searchesRoutes =
  ({ searchesService, usersService, requireAuth }: Deps): FastifyPluginAsyncZod =>
  async (app) => {
    // preValidation: after the rate limit (onRequest) and before body/params validation.
    app.addHook('preValidation', requireAuth)

    app.get(
      '/searches',
      { schema: { response: { 200: searchListResponseSchema } } },
      async (request) => ({ items: await searchesService.list(getAuth(request).userId) }),
    )

    app.post(
      '/searches',
      { schema: { body: createSearchSchema, response: { 201: searchSchema } } },
      async (request, reply) => {
        const auth = getAuth(request)
        await usersService.syncFromIdentity(auth) // searches reference the local user row
        return reply.status(201).send(await searchesService.create(auth.userId, request.body))
      },
    )

    app.get(
      '/searches/:id',
      { schema: { params: searchIdParamsSchema, response: { 200: searchSchema } } },
      async (request) => searchesService.get(getAuth(request).userId, request.params.id),
    )

    app.patch(
      '/searches/:id',
      {
        schema: {
          params: searchIdParamsSchema,
          body: updateSearchSchema,
          response: { 200: searchSchema },
        },
      },
      async (request) =>
        searchesService.update(getAuth(request).userId, request.params.id, request.body),
    )

    app.delete(
      '/searches/:id',
      { schema: { params: searchIdParamsSchema } },
      async (request, reply) => {
        await searchesService.remove(getAuth(request).userId, request.params.id)
        return reply.status(204).send()
      },
    )
  }
