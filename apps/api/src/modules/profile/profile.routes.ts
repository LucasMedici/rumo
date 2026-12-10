import { profileSchema, updateProfileSchema } from '@rumo/contracts'
import type { preValidationAsyncHookHandler } from 'fastify'
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod'
import { getAuth } from '../../shared/auth.js'
import type { UsersService } from '../identity/users.service.js'
import type { ProfileService } from './profile.service.js'

type Deps = {
  profileService: Pick<ProfileService, 'get' | 'update'>
  usersService: Pick<UsersService, 'syncFromIdentity'>
  requireAuth: preValidationAsyncHookHandler
}

export const profileRoutes =
  ({ profileService, usersService, requireAuth }: Deps): FastifyPluginAsyncZod =>
  async (app) => {
    // preValidation: after the rate limit (onRequest) and before body/params validation.
    app.addHook('preValidation', requireAuth)

    app.get('/profile', { schema: { response: { 200: profileSchema } } }, async (request) =>
      profileService.get(getAuth(request).userId),
    )

    // PATCH: each section of the screen sends only its own fields.
    app.patch(
      '/profile',
      { schema: { body: updateProfileSchema, response: { 200: profileSchema } } },
      async (request) => {
        const auth = getAuth(request)
        await usersService.syncFromIdentity(auth) // the profile references the local user row
        return profileService.update(auth.userId, request.body)
      },
    )
  }
