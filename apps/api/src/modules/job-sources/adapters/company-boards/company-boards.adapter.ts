import { type CompanyBoardsOptions, companyBoardsOptionsSchema } from '@rumo/contracts'
import { HttpError } from '../../../../infra/http/http-client.js'
import type { BoardInfo } from '../../../company-boards/company-board-directory.js'
import { inferSeniority } from '../../../jobs/domain/seniority.js'
import type { JobSourceAdapter, NormalizedPosting, RawPosting } from '../../core/adapter.js'
import { providers } from './providers.js'

const DEFAULT_PAUSE_MS = 300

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
    normalizationVersion: 2,
    minIntervalMs: 60 * 60 * 1000,
    alwaysCurrent: true, // career boards list only open jobs

    async *fetch(query, { http, report }) {
      // "all" was already replaced by the user's active boards when the run started.
      const wanted = [...new Set(query.options.flatMap((options) => options.boards))]
      const boards = await directory.describe(wanted)

      for (const [index, board] of boards.entries()) {
        if (index > 0) await sleep(pauseMs)
        report(`${board.name} (${index + 1} de ${boards.length})`)
        const provider = providers[board.provider]
        if (!provider) continue

        let response: unknown
        try {
          response = await http.getJson(provider.url(board.slug))
        } catch (error) {
          // A company that left its ATS (404) shouldn't fail the other boards.
          if (error instanceof HttpError && error.status === 404) continue
          throw error
        }
        for (const job of provider.jobs(response)) {
          const id = provider.id(job)
          if (!id) continue
          const payload: BoardPosting = {
            board: board.id,
            company: board.name,
            country: board.countryCode,
            job,
          }
          yield { externalId: `${board.id}:${id}`, payload }
        }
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
