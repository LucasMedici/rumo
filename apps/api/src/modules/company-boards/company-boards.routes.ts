import { companyBoardListResponseSchema } from '@rumo/contracts'
import type { preValidationAsyncHookHandler } from 'fastify'
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod'
import { getAuth } from '../../shared/auth.js'
import type { UsersService } from '../identity/users.service.js'
import type { CompanyBoardsService } from './company-boards.service.js'

type Deps = {
  companyBoardsService: Pick<CompanyBoardsService, 'list'>
  usersService: Pick<UsersService, 'syncFromIdentity'>
  requireAuth: preValidationAsyncHookHandler
}

export const companyBoardsRoutes =
  ({ companyBoardsService, usersService, requireAuth }: Deps): FastifyPluginAsyncZod =>
  async (app) => {
    // preValidation: after the rate limit (onRequest) and before body/params validation.
    app.addHook('preValidation', requireAuth)

    /** The user's companies: the search form offers the active ones to choose from. */
    app.get(
      '/company-boards',
      { schema: { response: { 200: companyBoardListResponseSchema } } },
      async (request) => {
        const auth = getAuth(request)
        await usersService.syncFromIdentity(auth) // the user's choices reference the user row
        return companyBoardsService.list(auth.userId)
      },
    )
  }
