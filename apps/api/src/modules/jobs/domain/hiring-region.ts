/**
 * What a job's text says about who it can hire, for someone living in Brazil: the location field
 * alone misses "Remote" jobs that say "must be authorized to work in the US" in the description.
 */

/** Signs that the company hires from abroad. Label shown to the user → pattern. */
const HIRES_ABROAD: [label: string, pattern: RegExp][] = [
  ['Brasil', /\b(brazil|brasil)\b/i],
  ['LATAM', /\b(latam|latin america|south america|americas)\b/i],
  ['qualquer lugar', /\b(worldwide|work from anywhere|anywhere in the world|globally remote)\b/i],
  ['Deel', /\bdeel\b/i],
  ['Remote.com', /\bremote\.com\b/i],
  ['Oyster', /\boyster hr\b/i],
  // Only the contract type: "government contractor" (US defense) is the opposite signal.
  [
    'contractor',
    /\b(independent contractor|as an? contractor|contractor (role|position|basis))\b/i,
  ],
]

const US = String.raw`(?:the\s+)?(?:u\.?s\.?a?|united states)`
/** Requirements that leave out someone living in Brazil. */
const US_ONLY: RegExp[] = [
  new RegExp(String.raw`\b(?:legally\s+)?authori[sz]ed\s+to\s+work\s+(?:in|for)\s+${US}`, 'i'),
  /\b(?:u\.?s\.?|united states)\s+citizens?(?:hip)?\s+(?:only|is\s+required|required)/i,
  /\bmust\s+be\s+an?\s+(?:u\.?s\.?|united states)\s+citizen/i,
  new RegExp(String.raw`\bmust\s+(?:be\s+)?(?:reside|located|based|live)\s+in\s+${US}`, 'i'),
  /\b(?:u\.?s\.?|united states)[- ]based\s+(?:candidates\s+)?only/i,
  /\b(?:u\.?s\.?|us)\s+time\s?zones?\s+only/i,
  /\b(?:security|secret|top secret|ts\/sci)\s+clearance\b/i,
]

/** The first sign that the company hires from abroad ("LATAM", "Deel"…), or null. */
export function hiresAbroad(text: string): string | null {
  return HIRES_ABROAD.find(([, pattern]) => pattern.test(text))?.[0] ?? null
}

/** The phrase that restricts the job to the US ("authorized to work in the US"…), or null. */
export function usOnlyRequirement(text: string): string | null {
  for (const pattern of US_ONLY) {
    const found = pattern.exec(text)
    // The sentence's period is not part of the phrase ("in the US." → "in the US"; "U.S." stays).
    if (found) return found[0].replace(/\s+/g, ' ').replace(/(?<!\.[a-z])\.$/i, '')
  }
  return null
}

/**
 * A job outside Brazil that only someone in the US can take: it restricts to the US and doesn't
 * say it hires from abroad ("US candidates must be authorized…; we also hire in LATAM" passes).
 */
export function isUsOnly(text: string): boolean {
  return usOnlyRequirement(text) !== null && hiresAbroad(text) === null
}

/** A posting outside Brazil restricted to the US (the searches don't store these). */
export function isUsOnlyJob(
  job: { countryCode: string | null; locationText: string | null; description: string },
  homeCountry: string | null = null,
): boolean {
  if ((job.countryCode ?? homeCountry) === 'BR') return false
  return isUsOnly(`${job.locationText ?? ''}\n${job.description}`)
}
