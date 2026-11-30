import {
  type CompanyBoardsOptions,
  companyBoards,
  companyBoardsOptionsSchema,
} from '@rumo/contracts'
import { HttpError } from '../../../../infra/http/http-client.js'
import { inferSeniority } from '../../../jobs/domain/seniority.js'
import type { JobSourceAdapter, NormalizedPosting, RawPosting } from '../../core/adapter.js'
import { providers } from './providers.js'

const DEFAULT_PAUSE_MS = 300

/** Raw payload: the provider's job plus which board it came from. */
type BoardPosting = { board: string; job: unknown }

/**
 * Company career sites on public ATS job boards (Greenhouse, Lever, Ashby). These endpoints are
 * public and meant for companies to show their own openings; we link back to the job on the
 * company's board and apply there. Each board returns all its open jobs at once (no search), so
 * Rumo's criteria do the filtering and only matching jobs are stored.
 */
export function createCompanyBoardsAdapter({
  pauseMs = DEFAULT_PAUSE_MS,
}: {
  pauseMs?: number
} = {}): JobSourceAdapter<CompanyBoardsOptions> {
  return {
    key: 'company-boards',
    optionsSchema: companyBoardsOptionsSchema,
    normalizationVersion: 1,
    minIntervalMs: 60 * 60 * 1000,
    alwaysCurrent: true, // career boards list only open jobs

    async *fetch(query, { http, report }) {
      const wanted = new Set(query.options.flatMap((options) => options.boards))
      const boards = companyBoards.filter((board) => wanted.has(board.id))

      for (const [index, board] of boards.entries()) {
        if (index > 0) await sleep(pauseMs)
        report(`${board.name} (${index + 1} de ${boards.length})`)
        const [providerKey, slug = ''] = board.id.split(':')
        const provider = providers[providerKey ?? '']
        if (!provider) continue

        let response: unknown
        try {
          response = await http.getJson(provider.url(slug))
        } catch (error) {
          // A company that left its ATS (404) shouldn't fail the other boards.
          if (error instanceof HttpError && error.status === 404) continue
          throw error
        }
        for (const job of provider.jobs(response)) {
          const id = provider.id(job)
          if (!id) continue
          const payload: BoardPosting = { board: board.id, job }
          yield { externalId: `${board.id}:${id}`, payload }
        }
      }
    },

    normalize(posting: RawPosting): NormalizedPosting {
      const { board: boardId, job } = posting.payload as BoardPosting
      const board = companyBoards.find((candidate) => candidate.id === boardId)
      const provider = providers[boardId?.split(':')[0] ?? '']
      if (!board || !provider) throw new Error(`Unknown company board: ${String(boardId)}`)

      const parsed = provider.parse(job)
      return {
        ...parsed,
        title: parsed.title.replace(/\s+/g, ' '),
        companyName: board.name,
        description: parsed.description || parsed.title,
        // Brazilian companies: a job without a country ("Remoto") is in Brazil.
        countryCode: parsed.countryCode ?? (board.group === 'br' ? 'BR' : null),
        seniority: inferSeniority(parsed.title),
      }
    },
  }
}

const sleep = (ms: number) =>
  ms > 0 ? new Promise((resolve) => setTimeout(resolve, ms)) : Promise.resolve()
