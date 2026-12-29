import { isForcedReload } from '@/lib/forced-reload'

// Notes typed and not saved yet, per job. In memory, outside the components: switching jobs, or
// leaving the page and coming back, finds the text as it was left. Reloading loses it, so the
// browser asks first while something is unsaved.

/** What the user typed on a job; `unsaved` when it differs from the saved notes. */
type NotesDraft = { text: string; unsaved: boolean }

/** Whether there is something to save. */
export function notesChanged(text: string, saved: string | null): boolean {
  return text.trim() !== (saved ?? '')
}

export function createNotesDrafts() {
  const drafts = new Map<string, NotesDraft>()
  const listeners = new Set<() => void>()
  const notify = () => {
    for (const listener of listeners) listener()
  }

  return {
    /** The draft of this job, or undefined when nothing was typed on it. */
    get: (jobId: string) => drafts.get(jobId)?.text,
    set(jobId: string, text: string, saved: string | null) {
      drafts.set(jobId, { text, unsaved: notesChanged(text, saved) })
      notify()
    },
    /** After saving `sent` (already trimmed): done, unless the user kept typing meanwhile. */
    saved(jobId: string, sent: string) {
      const draft = drafts.get(jobId)
      if (!draft) return
      if (!notesChanged(draft.text, sent)) drafts.delete(jobId)
      else drafts.set(jobId, { ...draft, unsaved: true })
      notify()
    },
    discard(jobId: string) {
      if (drafts.delete(jobId)) notify()
    },
    hasUnsaved: () => [...drafts.values()].some((draft) => draft.unsaved),
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
  }
}

/** This tab's drafts. */
export const notesDrafts = createNotesDrafts()

if (typeof window !== 'undefined') {
  window.addEventListener('beforeunload', (event) => {
    if (notesDrafts.hasUnsaved() && !isForcedReload()) event.preventDefault()
  })
}
