import type { Quality, QualitySignal } from '@rumo/contracts'

const ago = (days = 0) => (days === 0 ? 'hoje' : days === 1 ? 'ontem' : `há ${days} dias`)

/** "Aceita LATAM", "Contrata via Deel"… (the term comes from the description). */
function abroadLabel(term = ''): string {
  if (term === 'contractor') return 'Contrata como contractor'
  if (['Deel', 'Remote.com', 'Oyster'].includes(term)) return `Contrata via ${term}`
  return `Aceita ${term}`
}

/** Short text for the badge on the job card; null for signals the card doesn't show. */
export function qualityBadgeLabel(signal: QualitySignal): string | null {
  switch (signal.key) {
    case 'us_only':
      return 'Só para os EUA'
    case 'stale':
      return `Publicada ${ago(signal.days)}`
    case 'no_date':
      return 'Sem data de publicação'
    case 'direct':
      return 'Direto da empresa'
    case 'recent':
      return `Publicada ${ago(signal.days)}`
    case 'hires_abroad':
      return abroadLabel(signal.term)
    // The card already shows the salary itself.
    case 'salary':
    case 'no_salary':
      return null
  }
}

/** The badges for a card: the warnings first, at most `max`. */
export function qualityBadges(quality: Quality, max = 3): QualitySignal[] {
  return quality.signals
    .filter((signal) => signal.tone !== 'neutral' && qualityBadgeLabel(signal) !== null)
    .slice(0, max)
}

/** The sentence for the "Sobre a vaga" section in the job detail. */
export function describeQualitySignal(signal: QualitySignal): string {
  switch (signal.key) {
    case 'us_only':
      return `A descrição pede “${signal.term}”: só serve para quem pode trabalhar nos EUA.`
    case 'stale':
      return `Publicada ${ago(signal.days)} e ainda no ar: pode ser uma vaga parada (fantasma).`
    case 'no_date':
      return 'A fonte não informa quando a vaga foi publicada.'
    case 'direct':
      return 'Veio do site de carreira da própria empresa: você chega antes da multidão do LinkedIn.'
    case 'recent':
      return `Publicada ${ago(signal.days)}: menos concorrência.`
    case 'hires_abroad':
      return signal.term === 'contractor' ||
        ['Deel', 'Remote.com', 'Oyster'].includes(signal.term ?? '')
        ? `${abroadLabel(signal.term)}: estrutura para contratar quem mora fora dos EUA.`
        : `A descrição cita “${signal.term}”: a empresa contrata de fora dos EUA.`
    case 'salary':
      return 'Publica a faixa salarial: sinal de vaga real.'
    case 'no_salary':
      return 'Não publica a faixa salarial.'
  }
}
