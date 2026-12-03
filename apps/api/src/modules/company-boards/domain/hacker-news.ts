import {
  type BoardRef,
  boardId,
  parseBoardUrl,
} from '../../job-sources/adapters/company-boards/board-url.js'

/** A company found in a "Who is hiring" comment. */
export type FoundBoard = BoardRef & { name: string | null }

const ENTITIES: Record<string, string> = {
  '&#x2F;': '/',
  '&#x27;': "'",
  '&quot;': '"',
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&nbsp;': ' ',
}

/** HN comments come as HTML with entities ("https:&#x2F;&#x2F;jobs.lever.co&#x2F;acme"). */
function decode(html: string): string {
  return html.replace(
    /&#x2F;|&#x27;|&quot;|&amp;|&lt;|&gt;|&nbsp;/g,
    (entity) => ENTITIES[entity] ?? entity,
  )
}

const URLS = /https?:\/\/[^\s"'<>)]+/g

/**
 * The company's name: by convention the first part of the post, before the first "|"
 * ("Acme Corp | Senior Engineer | Remote"). Null when the post doesn't follow it.
 */
function companyName(text: string): string | null {
  const plain = text
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  if (!plain.includes('|')) return null
  const name = plain.split('|')[0]?.trim() ?? ''
  return name.length >= 2 && name.length <= 80 ? name : null
}

/**
 * Career sites on Greenhouse, Lever or Ashby linked from the top-level comments of a "Who is
 * hiring" thread (each comment is one company's post). One entry per board.
 */
export function boardsInHiringComments(comments: { text?: string | null }[]): FoundBoard[] {
  const found = new Map<string, FoundBoard>()
  for (const comment of comments) {
    if (!comment.text) continue
    const text = decode(comment.text)
    const name = companyName(text)
    for (const url of text.match(URLS) ?? []) {
      const ref = parseBoardUrl(url)
      if (ref && !found.has(boardId(ref))) found.set(boardId(ref), { ...ref, name })
    }
  }
  return [...found.values()]
}

/** "Ask HN: Who is hiring? (December 2026)" — the monthly threads (not "Who wants to be hired?"). */
export const isHiringThread = (title: string) => /^Ask HN: Who is hiring\?/i.test(title)
