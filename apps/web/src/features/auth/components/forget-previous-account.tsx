'use client'

import { useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { forceReload } from '@/lib/forced-reload'

/**
 * Signing out (or an expired session) reaches the sign-in screens without a page load, so the
 * previous account's data would still be in memory: the query cache and the forms of the pages
 * Next keeps hidden. Reloading once drops all of it before anyone signs in; the fresh page has
 * an empty cache, so it doesn't reload again.
 */
export function ForgetPreviousAccount() {
  const queryClient = useQueryClient()
  useEffect(() => {
    if (queryClient.getQueryCache().getAll().length > 0) forceReload()
  }, [queryClient])
  return null
}
