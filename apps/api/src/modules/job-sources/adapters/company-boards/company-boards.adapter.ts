import { type CompanyBoardsOptions, companyBoardsOptionsSchema } from '@rumo/contracts'
import { HttpError } from '../../../../infra/http/http-client.js'
import type { BoardInfo } from '../../../company-boards/company-board-directory.js'
import { inferSeniority } from '../../../jobs/domain/seniority.js'
import type { JobSourceAdapter, NormalizedPosting, RawPosting } from '../../core/adapter.js'
import { providers } from './providers.js'

const DEFAULT_PAUSE_MS = 300
/**
 * A platform that doesn't answer this many companies in a row is down: its other companies are not
 * tried (each one costs up to a minute of timeouts), and the other platforms go on.
 */
const MAX_UNANSWERED = 3
/** How many companies the error message names. */
const MAX_NAMED_FAILURES = 5

/** Raw payload: the provider's job plus the board it came from (name and country included). */
type BoardPosting = { board: string; company?: string; country?: string | null; job: unknown }

/**
 * Company career sites on public ATS job boards (Greenhouse, Lever, Ashby). These endpoints are
 * public and meant for companies to show their own openings; we link back to the job on the
 * company's board and apply there. Each board returns all its open jobs at once (no search), so
 * Rumo's criteria do the filtering and only matching jobs are stored.
 */
export function createCompanyBoardsAdapter({
  directory,
  pauseMs = DEFAULT_PAUSE_MS,
}: {
  /** Where the boards are ("Empresas" lives in the database). */
  directory: { describe(ids: string[]): Promise<BoardInfo[]> }
  pauseMs?: number
}): JobSourceAdapter<CompanyBoardsOptions> {
  return {
    key: 'company-boards',
    optionsSchema: companyBoardsOptionsSchema,
    // v2: company name and country come with the payload (boards moved to the database)
    normalizationVersion: 3,
    minIntervalMs: 60 * 60 * 1000,
    alwaysCurrent: true, // career boards list only open jobs

    async *fetch(query, { http, report }) {
      // "all" was already replaced by the user's active boards when the run started.
      const wanted = [...new Set(query.options.flatMap((options) => options.boards))]
      const boards = await directory.describe(wanted)
      const failures: string[] = []
      const unanswered = new Map<string, number>()

      for (const [index, board] of boards.entries()) {
        const provider = providers[board.provider]
        if (!provider) continue
        const silent = unanswered.get(board.provider) ?? 0
        if (silent >= MAX_UNANSWERED) {
          failures.push(`${board.name}: not tried, ${board.provider} is not answering`)
          continue
        }
        if (index > 0) await sleep(pauseMs)
        report(`${board.name} (${index + 1} de ${boards.length})`)

        // One company's error never stops the next ones: it is reported after all of them.
        const postings: RawPosting[] = []
        try {
          const response = await http.getJson(provider.url(board.slug))
          unanswered.delete(board.provider)
          for (const job of provider.jobs(response)) {
            const id = provider.id(job)
            if (!id) continue
            const payload: BoardPosting = {
              board: board.id,
              company: board.name,
              country: board.countryCode,
              job,
            }
            postings.push({ externalId: `${board.id}:${id}`, payload })
          }
        } catch (error) {
          const noAnswer = error instanceof HttpError && error.status === null
          if (noAnswer) unanswered.set(board.provider, silent + 1)
          else unanswered.delete(board.provider)
          // A company that left its ATS (404) isn't a failure.
          if (error instanceof HttpError && error.status === 404) continue
          failures.push(`${board.name}: ${error instanceof Error ? error.message : String(error)}`)
        }
        yield* postings
      }

      if (failures.length > 0) {
        const more = failures.length - MAX_NAMED_FAILURES
        throw new Error(
          `${failures.length} of ${boards.length} companies failed: ` +
            failures.slice(0, MAX_NAMED_FAILURES).join(' | ') +
            (more > 0 ? ` | and ${more} more` : ''),
        )
      }
    },

    normalize(posting: RawPosting): NormalizedPosting {
      const { board: boardId, company, country, job } = posting.payload as BoardPosting
      const [providerKey = '', slug = ''] = String(boardId ?? '').split(':')
      const provider = providers[providerKey]
      if (!provider || !slug) throw new Error(`Unknown company board: ${String(boardId)}`)

      const parsed = provider.parse(job)
      return {
        ...parsed,
        title: parsed.title.replace(/\s+/g, ' '),
        companyName: company || titleize(slug),
        description: parsed.description || parsed.title,
        // A job that doesn't say its country is where the company is (e.g. "Remoto" at Nubank).
        countryCode: parsed.countryCode ?? country ?? null,
        seniority: inferSeniority(parsed.title),
      }
    },
  }
}

/** "scale-ai" → "Scale Ai": a name for boards that don't have one. */
export function titleize(slug: string): string {
  return slug
    .split(/[-_.]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ')
}

const sleep = (ms: number) =>
  ms > 0 ? new Promise((resolve) => setTimeout(resolve, ms)) : Promise.resolve()
