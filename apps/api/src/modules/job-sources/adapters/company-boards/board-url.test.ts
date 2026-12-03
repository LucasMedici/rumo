import { describe, expect, it } from 'vitest'
import { parseBoardUrl } from './board-url.js'

describe('parseBoardUrl', () => {
  it.each([
    ['https://job-boards.greenhouse.io/anthropic', 'greenhouse', 'anthropic'],
    ['https://job-boards.greenhouse.io/anthropic/jobs/4020305008', 'greenhouse', 'anthropic'],
    ['boards.greenhouse.io/stone', 'greenhouse', 'stone'],
    ['https://boards.greenhouse.io/embed/job_board?for=vtex', 'greenhouse', 'vtex'],
    ['https://boards-api.greenhouse.io/v1/boards/ebanx/jobs?content=true', 'greenhouse', 'ebanx'],
    ['https://jobs.lever.co/palantir/6ed76ce8-4156', 'lever', 'palantir'],
    ['https://jobs.ashbyhq.com/openai', 'ashby', 'openai'],
  ])('%s → %s/%s', (url, provider, slug) => {
    expect(parseBoardUrl(url)).toEqual({ provider, slug })
  })

  it.each([
    'https://www.linkedin.com/company/anthropic/jobs',
    'https://openai.com/careers',
    'https://jobs.lever.co/',
    'javascript:alert(1)',
    'https://jobs.ashbyhq.com/Notion%20Labs', // spaces are not valid board names
    'not a url at all',
  ])('rejects %s', (url) => {
    expect(parseBoardUrl(url)).toBeNull()
  })
})
