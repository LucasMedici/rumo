/**
 * Word matching shared by the search criteria (job titles) and the technology extraction
 * (titles and descriptions): accents, case and gender endings don't matter, "back end",
 * "back-end" and "backend" are the same term, and "java" never matches "JavaScript".
 */

/** "(a)", "(o)", "(as)", "(os)", "(es)" and "/a" endings: "Desenvolvedor(a)" → "desenvolvedor". */
const GENDER_ENDINGS = /\s?\((?:a|o|as|os|es)\)|\/(?:a|as)\b/g

/** Feminine forms of common role words, so a term matches "Pessoa Desenvolvedora" too. */
const FEMININE: Record<string, string> = {
  desenvolvedora: 'desenvolvedor',
  desenvolvedoras: 'desenvolvedor',
  engenheira: 'engenheiro',
  engenheiras: 'engenheiro',
  programadora: 'programador',
  arquiteta: 'arquiteto',
  especialista: 'especialista',
}

/**
 * Lowercase words without accents or gender endings. Keeps "#" and "+" ("c#", "c++");
 * everything else splits words ("Node.js" → node, js; "Back-end" → back, end).
 */
export function words(text: string): string[] {
  return text
    .normalize('NFKD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(GENDER_ENDINGS, '')
    .split(/[^a-z0-9#+]+/)
    .filter(Boolean)
    .map((word) => FEMININE[word] ?? word)
}

/**
 * Whole-word match of a term in a title, tolerant to spacing and hyphens: "back end",
 * "back-end" and "backend" are the same term; "node" matches "Node.js" but "java" never
 * matches "JavaScript".
 */
export function hasTerm(titleWords: string[], termWords: string[]): boolean {
  if (termWords.length === 0) return false

  for (let start = 0; start + termWords.length <= titleWords.length; start++) {
    if (termWords.every((word, offset) => titleWords[start + offset] === word)) return true
  }

  const compactTerm = termWords.join('')
  for (let start = 0; start < titleWords.length; start++) {
    if (titleWords[start] === compactTerm) return true
    if (`${titleWords[start]}${titleWords[start + 1] ?? ''}` === compactTerm) return true
  }
  return false
}
