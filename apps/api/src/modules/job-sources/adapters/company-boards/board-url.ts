/** ATS providers whose public job boards Rumo reads. */
export const boardProviders = ['greenhouse', 'lever', 'ashby'] as const
export type BoardProvider = (typeof boardProviders)[number]

export type BoardRef = { provider: BoardProvider; slug: string }

const SLUG = /^[A-Za-z0-9._-]{1,100}$/

/**
 * Finds the ATS board behind a career site link: "https://job-boards.greenhouse.io/anthropic/jobs/1"
 * → greenhouse/anthropic, "jobs.lever.co/palantir" → lever/palantir, "jobs.ashbyhq.com/openai" →
 * ashby/openai. Null for anything else (company pages, other ATS, malformed links).
 */
export function parseBoardUrl(input: string): BoardRef | null {
  let url: URL
  try {
    url = new URL(/^https?:\/\//i.test(input.trim()) ? input.trim() : `https://${input.trim()}`)
  } catch {
    return null
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null
  const host = url.hostname.toLowerCase().replace(/^www\./, '')
  const segments = url.pathname.split('/').filter(Boolean).map(safeDecode)

  const ref = (provider: BoardProvider, slug: string | undefined | null): BoardRef | null =>
    slug && SLUG.test(slug) ? { provider, slug } : null

  if (host === 'boards.greenhouse.io' || host === 'job-boards.greenhouse.io') {
    // Embedded boards: boards.greenhouse.io/embed/job_board?for=acme
    if (segments[0] === 'embed') return ref('greenhouse', url.searchParams.get('for'))
    return ref('greenhouse', segments[0])
  }
  if (host === 'boards-api.greenhouse.io' && segments[0] === 'v1' && segments[1] === 'boards') {
    return ref('greenhouse', segments[2])
  }
  if (host === 'jobs.lever.co') return ref('lever', segments[0])
  if (host === 'jobs.ashbyhq.com') return ref('ashby', segments[0])
  return null
}

/** "greenhouse:anthropic" — the board's id in searches and payloads. */
export const boardId = (ref: BoardRef) => `${ref.provider}:${ref.slug}`

function safeDecode(segment: string): string {
  try {
    return decodeURIComponent(segment)
  } catch {
    return segment
  }
}
