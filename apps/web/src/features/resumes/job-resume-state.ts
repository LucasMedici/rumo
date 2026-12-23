import type { ResumeLanguage } from '@rumo/contracts'

// The "Currículo para esta vaga" section stays mounted while "Descobrir" switches jobs in the
// side panel, so everything it remembers is tied to the job it was done for: a choice or a
// generation made for job A never shows up (or acts) on job B.

/** The language the user picked, and for which job. */
export type LanguageChoice = { jobId: string; language: ResumeLanguage } | null

/** The picked language when it was picked for this job; otherwise the job's own language. */
export function languageFor(
  choice: LanguageChoice,
  jobId: string,
  detected: ResumeLanguage,
): ResumeLanguage {
  return choice?.jobId === jobId ? choice.language : detected
}

/**
 * Whether a generation (its request or the resume it made) is about this job: only then its
 * progress and errors show here, and the finished resume opens only while this job is on screen.
 */
export function belongsToJob(
  item: { jobId: string | null } | undefined | null,
  jobId: string,
): boolean {
  return item?.jobId === jobId
}
