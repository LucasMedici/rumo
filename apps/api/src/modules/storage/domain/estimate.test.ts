import { describe, expect, it } from 'vitest'
import { DEFAULT_BYTES_PER_JOB, estimateRemainingJobs, storageLevel } from './estimate.js'

const MB = 1024 * 1024

describe('storageLevel', () => {
  it.each([
    [100 * MB, 'ok'],
    [349 * MB, 'ok'],
    [350 * MB, 'warning'],
    [450 * MB, 'critical'],
    [600 * MB, 'critical'],
  ] as const)('%d bytes of 500 MB → %s', (used, level) => {
    expect(storageLevel(used, 500 * MB)).toBe(level)
  })
})

describe('estimateRemainingJobs', () => {
  it('uses the measured average once there are enough jobs', () => {
    expect(
      estimateRemainingJobs({
        usedBytes: 100 * MB,
        limitBytes: 500 * MB,
        appBytes: 20 * MB,
        jobCount: 1000,
      }),
    ).toEqual({ bytesPerJob: 20_972, remainingJobs: Math.floor((400 * MB) / 20_972) })
  })

  it('uses the default size while there are few jobs', () => {
    const result = estimateRemainingJobs({
      usedBytes: 12 * MB,
      limitBytes: 500 * MB,
      appBytes: 1.6 * MB,
      jobCount: 58,
    })
    expect(result.bytesPerJob).toBe(DEFAULT_BYTES_PER_JOB)
    expect(result.remainingJobs).toBe(Math.floor((488 * MB) / DEFAULT_BYTES_PER_JOB))
  })

  it('never goes negative past the limit', () => {
    expect(
      estimateRemainingJobs({ usedBytes: 600 * MB, limitBytes: 500 * MB, appBytes: 0, jobCount: 0 })
        .remainingJobs,
    ).toBe(0)
  })
})
