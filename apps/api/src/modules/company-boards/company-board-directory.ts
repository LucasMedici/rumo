import type { Prisma } from '../../infra/prisma.js'

/** What fetching a board needs: where it is and how to describe its jobs. */
export type BoardInfo = {
  /** "greenhouse:anthropic" */
  id: string
  provider: string
  slug: string
  name: string
  /** A job that doesn't say its country is assumed to be here (Brazilian companies: "BR"). */
  countryCode: string | null
}

/** Looks up company boards by id ("provider:slug"). Used by the "company-boards" source. */
export class CompanyBoardDirectory {
  constructor(private readonly prisma: Prisma) {}

  /** The boards among `ids` that exist, in the order given. */
  async describe(ids: string[]): Promise<BoardInfo[]> {
    if (ids.length === 0) return []
    const refs = ids.map((id) => {
      const [provider = '', slug = ''] = id.split(':')
      return { provider, slug }
    })
    const rows = await this.prisma.companyBoard.findMany({
      where: { OR: refs },
      select: { provider: true, slug: true, name: true, countryCode: true },
    })
    const byId = new Map(rows.map((row) => [`${row.provider}:${row.slug}`, row]))
    return ids.flatMap((id) => {
      const row = byId.get(id)
      return row ? [{ id, ...row }] : []
    })
  }
}
