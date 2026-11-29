import type { StorageLevel } from '@rumo/contracts'

/**
 * Used while there are too few jobs to measure a meaningful average (fixed overhead of empty
 * tables and indexes would inflate it). Measured in the real database: ~15–25 kB per job.
 */
export const DEFAULT_BYTES_PER_JOB = 20 * 1024
const MIN_JOBS_FOR_AVERAGE = 200

export function storageLevel(usedBytes: number, limitBytes: number): StorageLevel {
  const ratio = usedBytes / limitBytes
  if (ratio >= 0.9) return 'critical'
  if (ratio >= 0.7) return 'warning'
  return 'ok'
}

/**
 * How many more jobs fit before the limit, using the average size of a job in Rumo's tables
 * (job + listing + raw payload + links + indexes). An estimate: descriptions vary a lot.
 */
export function estimateRemainingJobs(input: {
  usedBytes: number
  limitBytes: number
  appBytes: number
  jobCount: number
}): { bytesPerJob: number; remainingJobs: number } {
  const bytesPerJob =
    input.jobCount >= MIN_JOBS_FOR_AVERAGE
      ? Math.max(1, Math.round(input.appBytes / input.jobCount))
      : DEFAULT_BYTES_PER_JOB
  const free = Math.max(0, input.limitBytes - input.usedBytes)
  return { bytesPerJob, remainingJobs: Math.floor(free / bytesPerJob) }
}
