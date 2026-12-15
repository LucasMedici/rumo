import {
  aiConnectionSchema,
  aiConnectionsResponseSchema,
  aiConnectionWithModelsSchema,
  aiProviderSchema,
  saveAiConnectionSchema,
  updateAiConnectionSchema,
} from '@rumo/contracts'
import type { preValidationAsyncHookHandler } from 'fastify'
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod'
import { z } from 'zod'
import { getAuth } from '../../shared/auth.js'
import type { UsersService } from '../identity/users.service.js'
import type { AiConnectionsService } from './ai-connections.service.js'

type Deps = {
  aiConnectionsService: Pick<
    AiConnectionsService,
    'list' | 'connect' | 'models' | 'setModel' | 'remove'
  >
  usersService: Pick<UsersService, 'syncFromIdentity'>
  requireAuth: preValidationAsyncHookHandler
}

const providerParams = z.object({ provider: aiProviderSchema })

export const aiRoutes =
  ({ aiConnectionsService, usersService, requireAuth }: Deps): FastifyPluginAsyncZod =>
  async (app) => {
    // preValidation: after the rate limit (onRequest) and before body/params validation.
    app.addHook('preValidation', requireAuth)

    app.get(
      '/ai/connections',
      { schema: { response: { 200: aiConnectionsResponseSchema } } },
      async (request) => aiConnectionsService.list(getAuth(request).userId),
    )

    app.put(
      '/ai/connections/:provider',
      {
        // Each call tests a key with the platform: a tight limit keeps the route from being used
        // to check lists of leaked keys.
        config: { rateLimit: { max: 10, timeWindow: '1 minute' } },
        schema: {
          params: providerParams,
          body: saveAiConnectionSchema,
          response: { 200: aiConnectionWithModelsSchema },
        },
      },
      async (request) => {
        const auth = getAuth(request)
        await usersService.syncFromIdentity(auth) // the connection references the local user row
        return aiConnectionsService.connect(
          auth.userId,
          request.params.provider,
          request.body.apiKey,
        )
      },
    )

    app.get(
      '/ai/connections/:provider/models',
      { schema: { params: providerParams, response: { 200: aiConnectionWithModelsSchema } } },
      async (request) =>
        aiConnectionsService.models(getAuth(request).userId, request.params.provider),
    )

    app.patch(
      '/ai/connections/:provider',
      {
        schema: {
          params: providerParams,
          body: updateAiConnectionSchema,
          response: { 200: aiConnectionSchema },
        },
      },
      async (request) =>
        aiConnectionsService.setModel(
          getAuth(request).userId,
          request.params.provider,
          request.body.model,
        ),
    )

    app.delete(
      '/ai/connections/:provider',
      { schema: { params: providerParams } },
      async (request, reply) => {
        await aiConnectionsService.remove(getAuth(request).userId, request.params.provider)
        return reply.status(204).send()
      },
    )
  }
