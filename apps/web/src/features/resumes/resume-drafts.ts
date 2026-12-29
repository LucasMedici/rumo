import type { ResumeContent } from '@rumo/contracts'
import { isForcedReload } from '@/lib/forced-reload'
import { draftChanged, type ResumeDraft, toDraft } from './resume-draft'

// Resumes being edited, by id. In memory, outside the components: leaving the page and coming back
// finds the edit as it was left. Reloading loses it, so the browser asks first when something
// changed.

type Entry = { draft: ResumeDraft; saved: ResumeContent }

export function createResumeDrafts() {
  const entries = new Map<string, Entry>()
  const listeners = new Set<() => void>()
  const notify = () => {
    for (const listener of listeners) listener()
  }

  return {
    /** The draft of this resume; undefined when it isn't being edited. */
    get: (id: string) => entries.get(id)?.draft,
    start(id: string, content: ResumeContent) {
      entries.set(id, { draft: toDraft(content), saved: content })
      notify()
    },
    update(id: string, change: (draft: ResumeDraft) => ResumeDraft) {
      const entry = entries.get(id)
      if (!entry) return
      entries.set(id, { ...entry, draft: change(entry.draft) })
      notify()
    },
    /** Ends the edit (saved or given up). */
    finish(id: string) {
      if (entries.delete(id)) notify()
    },
    changed(id: string) {
      const entry = entries.get(id)
      return entry !== undefined && draftChanged(entry.draft, entry.saved)
    },
    hasUnsaved: () => [...entries.values()].some(({ draft, saved }) => draftChanged(draft, saved)),
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
  }
}

/** This tab's drafts. */
export const resumeDrafts = createResumeDrafts()

if (typeof window !== 'undefined') {
  window.addEventListener('beforeunload', (event) => {
    if (resumeDrafts.hasUnsaved() && !isForcedReload()) event.preventDefault()
  })
}
