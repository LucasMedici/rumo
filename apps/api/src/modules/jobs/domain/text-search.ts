/** Lowercase, without accents and repeated spaces ("Sênior  Node" → "senior node"). */
export function normalizeText(text: string): string {
  return text
    .normalize('NFKD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * Free-text filter: every word typed must appear somewhere in the fields (title, company…),
 * ignoring accents and case. Partial words count ("eng" finds "Engenheiro"), so results show up
 * while typing. An empty query matches everything.
 */
export function matchesText(query: string, fields: (string | null | undefined)[]): boolean {
  const words = normalizeText(query).split(' ').filter(Boolean)
  if (words.length === 0) return true
  const haystack = normalizeText(fields.filter(Boolean).join(' '))
  return words.every((word) => haystack.includes(word))
}
