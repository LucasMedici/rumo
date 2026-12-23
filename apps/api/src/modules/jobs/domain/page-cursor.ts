/**
 * Position of a job in a list sorted by descending values: the scores first (only when sorted by
 * match), then the date and the id, which makes it unique.
 */
export interface PagePosition {
  scores: number[]
  at: Date
  id: string
}

/** The `nextCursor` of a page that ends at this position (format in contracts' pageCursorSchema). */
export function encodeCursor({ scores, at, id }: PagePosition): string {
  return [...scores, at.toISOString(), id].join('_')
}

/** Reads a cursor the contract already validated. */
export function decodeCursor(cursor: string): PagePosition {
  const parts = cursor.split('_')
  return {
    scores: parts.slice(0, -2).map(Number),
    at: new Date(parts.at(-2) ?? ''),
    id: parts.at(-1) ?? '',
  }
}

/** Sort order of the lists: negative when `a` comes before `b` (higher values first). */
export function comparePositions(a: PagePosition, b: PagePosition): number {
  for (const [index, score] of a.scores.entries()) {
    const difference = (b.scores[index] ?? 0) - score
    if (difference !== 0) return difference
  }
  const newest = b.at.getTime() - a.at.getTime()
  if (newest !== 0) return newest
  return a.id === b.id ? 0 : a.id > b.id ? -1 : 1
}
