import { cleanupPreviewSchema, cleanupResultSchema, storageSummarySchema } from '@rumo/contracts'
import type { preValidationAsyncHookHandler } from 'fastify'
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod'
import type { StorageService } from './storage.service.js'

type Deps = {
  storageService: Pick<StorageService, 'summary' | 'cleanupPreview' | 'cleanup'>
  requireAuth: preValidationAsyncHookHandler
}

export const storageRoutes =
  ({ storageService, requireAuth }: Deps): FastifyPluginAsyncZod =>
  async (app) => {
    // preValidation: after the rate limit (onRequest) and before body/params validation.
    app.addHook('preValidation', requireAuth)

    app.get('/storage', { schema: { response: { 200: storageSummarySchema } } }, async () =>
      storageService.summary(),
    )

    app.get('/storage/cleanup', { schema: { response: { 200: cleanupPreviewSchema } } }, async () =>
      storageService.cleanupPreview(),
    )

    app.post('/storage/cleanup', { schema: { response: { 200: cleanupResultSchema } } }, async () =>
      storageService.cleanup(),
    )
  }
