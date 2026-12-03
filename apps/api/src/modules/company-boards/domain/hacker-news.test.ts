import { describe, expect, it } from 'vitest'
import { boardsInHiringComments, isHiringThread } from './hacker-news.js'

// Shaped like the Algolia HN API returns comment texts (HTML with entities).
const comments = [
  {
    text: 'Acme AI | Forward Deployed Engineer | REMOTE (Americas) | Full-time<p>We build agents.<p>Apply: <a href="https:&#x2F;&#x2F;jobs.ashbyhq.com&#x2F;acme-ai" rel="nofollow">https:&#x2F;&#x2F;jobs.ashbyhq.com&#x2F;acme-ai</a>',
  },
  {
    text: 'Globex | Backend (Go, Postgres) | São Paulo or Remote<p><a href="https:&#x2F;&#x2F;job-boards.greenhouse.io&#x2F;globex&#x2F;jobs&#x2F;123">careers</a> and also https:&#x2F;&#x2F;jobs.lever.co&#x2F;globex-labs',
  },
  { text: 'No pipes here, just a link to our site https:&#x2F;&#x2F;initech.com&#x2F;careers' },
  { text: 'Hooli: we are hiring! https:&#x2F;&#x2F;jobs.ashbyhq.com&#x2F;hooli' },
  { text: null },
  // The same board posted twice: kept once.
  { text: 'Acme AI | Another role | https:&#x2F;&#x2F;jobs.ashbyhq.com&#x2F;acme-ai&#x2F;abc' },
]

describe('boardsInHiringComments', () => {
  it('finds Greenhouse, Lever and Ashby boards with the company name before the first "|"', () => {
    expect(boardsInHiringComments(comments)).toEqual([
      { provider: 'ashby', slug: 'acme-ai', name: 'Acme AI' },
      { provider: 'greenhouse', slug: 'globex', name: 'Globex' },
      { provider: 'lever', slug: 'globex-labs', name: 'Globex' },
      { provider: 'ashby', slug: 'hooli', name: null },
    ])
  })
})

describe('isHiringThread', () => {
  it('matches only the monthly "Who is hiring" threads', () => {
    expect(isHiringThread('Ask HN: Who is hiring? (December 2026)')).toBe(true)
    expect(isHiringThread('Ask HN: Who wants to be hired? (December 2026)')).toBe(false)
    expect(isHiringThread('Ask HN: Freelancer? Seeking freelancer? (December 2026)')).toBe(false)
  })
})
