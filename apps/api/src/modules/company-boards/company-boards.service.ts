import type { CompanyBoard, CompanyBoardStatus } from '@rumo/contracts'
import { z } from 'zod'
import type { Prisma as PrismaTypes } from '../../generated/prisma/client.js'
import { type HttpClient, HttpError } from '../../infra/http/http-client.js'
import type { Prisma } from '../../infra/prisma.js'
import { type BoardRef, boardId } from '../job-sources/adapters/company-boards/board-url.js'
import { titleize } from '../job-sources/adapters/company-boards/company-boards.adapter.js'
import { providers } from '../job-sources/adapters/company-boards/providers.js'
import { inferSeniority } from '../jobs/domain/seniority.js'
import { compileCriteria, matchesCriteria } from '../searches/domain/criteria.js'
import type { SearchesService } from '../searches/searches.service.js'
import { boardsInHiringComments, type FoundBoard, isHiringThread } from './domain/hacker-news.js'

type Logger = Pick<Console, 'info' | 'warn' | 'error'>

const boardInclude = { board: true } satisfies PrismaTypes.UserCompanyBoardInclude
type UserBoardRow = PrismaTypes.UserCompanyBoardGetPayload<{ include: typeof boardInclude }>

/** "Who is hiring" threads read in one discovery (the latest months). */
const HIRING_THREADS = 2
/** Boards checked in one discovery (each one is a request to the company's ATS). */
const MAX_CANDIDATES = 150
const HN_API = 'https://hn.algolia.com/api/v1'

/** The "Who is hiring" threads are monthly: once a week is enough to catch a new one. */
const DISCOVERY_INTERVAL_MS = 7 * 24 * 60 * 60 * 1000

/**
 * The company career sites each user's searches fetch ("all active companies"): Rumo's catalog
 * plus the companies found in the "Who is hiring" threads of Hacker News that have jobs fitting
 * the user's searches. Boards are global facts; the status is per user.
 */
export class CompanyBoardsService {
  /** When each user's companies were last discovered (in memory: a restart allows one more). */
  private readonly lastDiscovery = new Map<string, Date>()

  constructor(
    private readonly deps: {
      prisma: Prisma
      http: HttpClient
      searches: Pick<SearchesService, 'findRunnable'>
      /** Pause between requests to the companies' ATS (courtesy). */
      pauseMs?: number
      logger?: Logger
    },
  ) {}

  private get logger(): Logger {
    return this.deps.logger ?? console
  }

  async list(userId: string): Promise<{ items: CompanyBoard[] }> {
    await this.ensureDefaults(userId)
    const rows = await this.deps.prisma.userCompanyBoard.findMany({
      where: { userId },
      include: boardInclude,
    })
    const items = rows
      .map(toCompanyBoard)
      .sort(
        (a, b) => (b.matchingJobs ?? -1) - (a.matchingJobs ?? -1) || a.name.localeCompare(b.name),
      )
    return { items }
  }

  /** The boards fetched by searches with "all active companies" ("provider:slug"). */
  async activeBoardIds(userId: string): Promise<string[]> {
    await this.ensureDefaults(userId)
    const rows = await this.deps.prisma.userCompanyBoard.findMany({
      where: { userId, status: 'active' },
      include: boardInclude,
      orderBy: { createdAt: 'asc' },
    })
    return rows.map((row) =>
      boardId({ provider: row.board.provider as BoardRef['provider'], slug: row.board.slug }),
    )
  }

  /**
   * Finds companies in the latest "Who is hiring" threads of Hacker News, at most once a week
   * per user (the threads are monthly), and starts fetching those that have open jobs fitting
   * the user's searches. Companies the user already has (in any status) are left as they are.
   * Part of "Buscar vagas"; never throws (a failure only skips the discovery this time).
   */
  async discoverIfDue(userId: string, report: (stage: string) => void): Promise<number> {
    const last = this.lastDiscovery.get(userId)
    if (last && Date.now() - last.getTime() < DISCOVERY_INTERVAL_MS) return 0
    this.lastDiscovery.set(userId, new Date())

    const { http, prisma } = this.deps
    let added = 0
    try {
      report('Procurando empresas novas no Hacker News')
      const search = z
        .object({ hits: z.array(z.object({ objectID: z.string(), title: z.string().nullish() })) })
        .parse(
          await http.getJson(
            `${HN_API}/search_by_date?tags=story,author_whoishiring&hitsPerPage=20`,
          ),
        )
      const threads = search.hits
        .filter((hit) => isHiringThread(hit.title ?? ''))
        .slice(0, HIRING_THREADS)

      const found = new Map<string, FoundBoard>()
      for (const thread of threads) {
        const item = z
          .object({ children: z.array(z.object({ text: z.string().nullish() })).default([]) })
          .parse(await http.getJson(`${HN_API}/items/${thread.objectID}`))
        for (const board of boardsInHiringComments(item.children)) {
          if (!found.has(boardId(board))) found.set(boardId(board), board)
        }
      }

      const known = await prisma.userCompanyBoard.findMany({
        where: { userId },
        select: { board: { select: { provider: true, slug: true } } },
      })
      const knownIds = new Set(known.map(({ board }) => `${board.provider}:${board.slug}`))
      const candidates = [...found.values()]
        .filter((board) => !knownIds.has(boardId(board)))
        .slice(0, MAX_CANDIDATES)

      const criteria = await this.criteriaOf(userId)
      for (const [index, candidate] of candidates.entries()) {
        report(
          `Conferindo empresas do Hacker News (${index + 1} de ${candidates.length}) · ${added} com vagas para você`,
        )
        try {
          const check = await this.check(userId, candidate, null, criteria)
          // Only companies with jobs that fit the user's searches are worth fetching every time.
          if (check && check.matchingJobs > 0) {
            const name = candidate.name ?? check.name ?? titleize(candidate.slug)
            await this.save(userId, candidate, { ...check, name, status: 'active' })
            added++
          }
        } catch (error) {
          this.logger.warn({ err: error, board: boardId(candidate) }, 'company check failed')
        }
        await sleep(this.deps.pauseMs ?? 300)
      }
    } catch (error) {
      this.logger.error({ err: error }, 'company discovery failed')
    }
    return added
  }

  /**
   * Fetches a board (the light request) and counts its open jobs and those that fit the user's
   * searches. Null when the board doesn't exist (404).
   */
  private async check(
    userId: string,
    ref: BoardRef,
    countryCode: string | null,
    criteria?: ReturnType<typeof compileCriteria>[],
  ): Promise<{ name: string | null; openJobs: number; matchingJobs: number } | null> {
    const provider = providers[ref.provider]
    if (!provider) return null
    let response: unknown
    try {
      response = await this.deps.http.getJson(provider.checkUrl(ref.slug))
    } catch (error) {
      if (error instanceof HttpError && error.status === 404) return null
      throw error
    }

    const targets = criteria ?? (await this.criteriaOf(userId))
    let openJobs = 0
    let matchingJobs = 0
    for (const raw of provider.jobs(response)) {
      openJobs++
      try {
        const job = provider.parse(raw)
        const matchable = {
          ...job,
          countryCode: job.countryCode ?? countryCode,
          seniority: inferSeniority(job.title),
        }
        if (targets.some((target) => matchesCriteria(matchable, target))) matchingJobs++
      } catch {
        // An unusual job doesn't make the board invalid.
      }
    }

    let name: string | null = null
    if (provider.nameUrl && provider.name) {
      try {
        name = provider.name(await this.deps.http.getJson(provider.nameUrl(ref.slug)))
      } catch {
        // The name is a nicety: the slug works too.
      }
    }
    return { name, openJobs, matchingJobs }
  }

  /** The criteria of the user's active searches (a job fits if it fits any of them). */
  private async criteriaOf(userId: string) {
    const searches = await this.deps.searches.findRunnable(userId)
    return searches.map((search) => compileCriteria(search.criteria))
  }

  private async save(
    userId: string,
    ref: BoardRef,
    data: {
      name: string
      status: CompanyBoardStatus
      openJobs: number
      matchingJobs: number
    },
  ): Promise<CompanyBoard> {
    const { prisma } = this.deps
    const now = new Date()
    const board = await prisma.companyBoard.upsert({
      where: { provider_slug: { provider: ref.provider, slug: ref.slug } },
      create: {
        provider: ref.provider,
        slug: ref.slug,
        name: data.name,
        origin: 'hacker_news',
        openJobs: data.openJobs,
        lastCheckedAt: now,
      },
      update: { openJobs: data.openJobs, lastCheckedAt: now },
    })
    const row = await prisma.userCompanyBoard.upsert({
      where: { userId_boardId: { userId, boardId: board.id } },
      create: { userId, boardId: board.id, status: data.status, matchingJobs: data.matchingJobs },
      update: { status: data.status, matchingJobs: data.matchingJobs },
      include: boardInclude,
    })
    return toCompanyBoard(row)
  }

  /** Rumo's catalog companies start active for every user (until they ignore one). */
  private async ensureDefaults(userId: string): Promise<void> {
    const catalog = await this.deps.prisma.companyBoard.findMany({
      where: { origin: 'catalog', users: { none: { userId } } },
      select: { id: true },
    })
    if (catalog.length === 0) return
    await this.deps.prisma.userCompanyBoard.createMany({
      data: catalog.map((board) => ({ userId, boardId: board.id, status: 'active' as const })),
      skipDuplicates: true,
    })
  }
}

function toCompanyBoard(row: UserBoardRow): CompanyBoard {
  const { board } = row
  const provider = board.provider as BoardRef['provider']
  return {
    id: board.id,
    boardId: boardId({ provider, slug: board.slug }),
    provider,
    slug: board.slug,
    name: board.name,
    countryCode: board.countryCode,
    origin: board.origin,
    status: row.status,
    openJobs: board.openJobs,
    matchingJobs: row.matchingJobs,
    lastCheckedAt: board.lastCheckedAt?.toISOString() ?? null,
    url: providers[provider]?.pageUrl(board.slug) ?? `https://${provider}.com`,
  }
}

const sleep = (ms: number) =>
  ms > 0 ? new Promise((resolve) => setTimeout(resolve, ms)) : Promise.resolve()
