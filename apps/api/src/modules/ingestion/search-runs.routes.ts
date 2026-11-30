import {
  latestBatchResponseSchema,
  searchBatchSchema,
  startSearchBatchSchema,
} from '@rumo/contracts'
import type { preValidationAsyncHookHandler } from 'fastify'
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod'
import { getAuth } from '../../shared/auth.js'
import type { SearchRunsService } from './search-runs.service.js'

type Deps = {
  searchRunsService: Pick<SearchRunsService, 'start' | 'latest'>
  requireAuth: preValidationAsyncHookHandler
}

export const searchRunsRoutes =
  ({ searchRunsService, requireAuth }: Deps): FastifyPluginAsyncZod =>
  async (app) => {
    // preValidation: after the rate limit (onRequest) and before body/params validation.
    app.addHook('preValidation', requireAuth)

    /** "Buscar vagas": 202, the batch runs in the background (poll `/searches/runs/latest`). */
    app.post(
      '/searches/runs',
      { schema: { body: startSearchBatchSchema, response: { 202: searchBatchSchema } } },
      async (request, reply) =>
        reply
          .status(202)
          .send(await searchRunsService.start(getAuth(request).userId, request.body)),
    )

    app.get(
      '/searches/runs/latest',
      { schema: { response: { 200: latestBatchResponseSchema } } },
      async (request) => ({ batch: await searchRunsService.latest(getAuth(request).userId) }),
    )
  }
