// Generates public/data/locations.json, the places offered by the profile's location fields:
// every Brazilian municipality (IBGE's public API) and the countries' names in pt-BR (from the
// runtime's Intl data, ISO 3166-1 codes that are countries today).
//
// Run from apps/web: node scripts/gen-locations.mjs
import { writeFileSync } from 'node:fs'

const IBGE_URL = 'https://servicodados.ibge.gov.br/api/v1/localidades/municipios?view=nivelado'
const OUTPUT = new URL('../public/data/locations.json', import.meta.url)

// Codes Intl knows that are not countries (regions, deprecated or reserved codes).
const NOT_COUNTRIES = new Set(
  'EU EZ UN QO XA XB ZZ AC CP DG EA IC TA CQ AN BU CS DD FX NT SU TP UK YD YU ZR'.split(' '),
)

const response = await fetch(IBGE_URL, { signal: AbortSignal.timeout(60_000) })
if (!response.ok) throw new Error(`IBGE answered ${response.status}`)
const rows = await response.json()

const cities = {}
for (const row of rows) {
  const uf = row['UF-sigla']
  cities[uf] = [...(cities[uf] ?? []), row['municipio-nome']]
}
const byState = Object.fromEntries(
  Object.keys(cities)
    .sort()
    .map((uf) => [uf, cities[uf].sort((a, b) => a.localeCompare(b, 'pt-BR'))]),
)

const names = new Intl.DisplayNames(['pt-BR'], { type: 'region', fallback: 'none' })
const countries = new Set()
for (let a = 65; a <= 90; a++) {
  for (let b = 65; b <= 90; b++) {
    const code = String.fromCharCode(a, b)
    const name = NOT_COUNTRIES.has(code) ? undefined : names.of(code)
    if (name) countries.add(name)
  }
}

writeFileSync(
  OUTPUT,
  JSON.stringify({
    countries: [...countries].sort((a, b) => a.localeCompare(b, 'pt-BR')),
    cities: byState,
  }),
)
console.log(`${rows.length} municipalities, ${countries.size} countries`)
