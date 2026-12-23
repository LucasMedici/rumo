// "Descobrir" switches jobs in a side panel that stays mounted, so what the user is typing is tied
// to the job it was typed on: a draft for job A never shows up (or gets saved) on job B.

/** What the user typed and didn't save yet, and on which job; null when nothing was typed. */
export type NotesDraft = { jobId: string; text: string } | null

/** The text in the field: the draft when it was typed on this job; otherwise the saved notes. */
export function notesText(draft: NotesDraft, jobId: string, saved: string | null): string {
  return draft?.jobId === jobId ? draft.text : (saved ?? '')
}

/** Whether there is something to save. */
export function notesChanged(text: string, saved: string | null): boolean {
  return text.trim() !== (saved ?? '')
}

/** After saving `sent` on a job: that draft is done, unless the user kept typing meanwhile. */
export function draftAfterSave(draft: NotesDraft, jobId: string, sent: string): NotesDraft {
  return draft?.jobId === jobId && draft.text === sent ? null : draft
}
