let forced = false

/**
 * Reloads to drop everything in memory, because the account changed. Nothing may stop it, not even
 * the "unsaved text" question: what is on screen belongs to the previous account.
 */
export function forceReload() {
  forced = true
  window.location.reload()
}

export const isForcedReload = () => forced
