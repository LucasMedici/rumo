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

/** A request to generate a resume, as the page remembers it. */
export type GenerationAttempt = { jobId: string | null; pending: boolean; error: unknown }

export type JobGeneration = { pending: boolean; error: unknown }

/** Where a job's generation stands: running, or the error of its latest attempt. */
export function jobGeneration(attempts: GenerationAttempt[], jobId: string | null): JobGeneration {
  const own = attempts.filter((attempt) => jobId !== null && attempt.jobId === jobId)
  const pending = own.some((attempt) => attempt.pending)
  return { pending, error: pending ? null : (own.at(-1)?.error ?? null) }
}

/**
 * Whether a generation (its request or the resume it made) is about this job: the finished resume
 * opens only while its job is on screen.
 */
export function belongsToJob(
  item: { jobId: string | null } | undefined | null,
  jobId: string,
): boolean {
  return item?.jobId === jobId
}
