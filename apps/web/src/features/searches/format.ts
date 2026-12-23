import type {
  IngestionRun,
  Search,
  SearchBatch,
  SearchLocation,
  Seniority,
  WorkMode,
} from '@rumo/contracts'
import { SENIORITY_LABELS, WORK_MODE_LABELS } from '../jobs/format'

export const SOURCE_LABELS: Record<string, string> = {
  himalayas: 'Himalayas',
  'company-boards': 'Sites das empresas',
  remotive: 'Remotive',
  jobicy: 'Jobicy',
  'github-issues': 'GitHub (comunidade BR)',
}

export const SOURCE_DESCRIPTIONS: Record<string, string> = {
  'company-boards':
    'Vagas direto dos sites de carreira (Greenhouse, Lever, Ashby) das empresas que você escolheu em Empresas.',
  himalayas:
    'Maior fonte de vagas remotas (~118 mil). Traz só as abertas a quem está no Brasil: do Brasil e remotas internacionais.',
  remotive: 'Vagas remotas internacionais. A fonte permite no máximo 4 buscas por dia.',
  jobicy:
    'Vagas remotas da última semana abertas à América Latina (Brasil, LATAM ou qualquer lugar).',
  'github-issues': 'Vagas de tecnologia publicadas pela comunidade brasileira no GitHub.',
}

export const GITHUB_REPO_LABELS: Record<string, string> = {
  'backend-br/vagas': 'Backend',
  'frontendbr/vagas': 'Frontend',
  'CocoaHeadsBrasil/vagas': 'iOS',
  'dotnetdevbr/vagas': '.NET',
}

export const LOCATION_LABELS: Record<SearchLocation, string> = {
  brazil: 'Brasil',
  remote_international: 'Remoto internacional',
}

export const LOCATION_HINTS: Record<SearchLocation, string> = {
  brazil: 'Presencial, híbrido ou remoto no Brasil',
  remote_international: 'Remoto no exterior, aceitando quem mora no Brasil',
}

/** Seniorities offered in the form (manager/principal are rarely what someone searches for). */
export const SENIORITY_OPTIONS: Seniority[] = ['intern', 'junior', 'mid', 'senior', 'staff', 'lead']
export const WORK_MODE_OPTIONS: WorkMode[] = ['remote', 'hybrid', 'onsite']

/** "a, b, c +5": the first items and how many more. */
export const shortList = (items: string[], max = 4) =>
  items.length > max ? `${items.slice(0, max).join(', ')} +${items.length - max}` : items.join(', ')

/** One line describing what the search looks for ("node, typescript · Pleno, Sênior · Brasil"). */
export function describeCriteria(criteria: Search['criteria']): string {
  const parts = [
    criteria.includeTerms.length > 0 ? shortList(criteria.includeTerms) : 'Qualquer cargo',
    criteria.seniorities.length > 0
      ? criteria.seniorities.map((value) => SENIORITY_LABELS[value]).join(', ')
      : null,
    criteria.locations.length > 0
      ? criteria.locations.map((value) => LOCATION_LABELS[value]).join(' ou ')
      : null,
    criteria.workModes.length > 0
      ? criteria.workModes.map((value) => WORK_MODE_LABELS[value]).join(', ')
      : null,
  ]
  return parts.filter(Boolean).join(' · ')
}

const time = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' })
const dayMonth = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit' })

/** "hoje às 14:02", "ontem às 09:10", "amanhã às 08:00", "25/11 às 18:30". */
export function formatWhen(iso: string, now = new Date()): string {
  const date = new Date(iso)
  const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
  const days = Math.round((startOfDay(now) - startOfDay(date)) / 86_400_000)
  const day =
    days === 0 ? 'hoje' : days === 1 ? 'ontem' : days === -1 ? 'amanhã' : dayMonth.format(date)
  return `${day} às ${time.format(date)}`
}

/** Comma- or line-separated text → trimmed list without duplicates. */
export function parseList(text: string): string[] {
  const seen = new Set<string>()
  return text
    .split(/[,\n]/)
    .map((item) => item.trim())
    .filter((item) => {
      const key = item.toLowerCase()
      if (!item || seen.has(key)) return false
      seen.add(key)
      return true
    })
}

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`

/** Waiting runs are created as "running" and get a stage once their turn comes. */
export const isQueued = (run: IngestionRun) => run.status === 'running' && run.stage === null
const isDone = (run: IngestionRun) => run.status !== 'running'

/** What the progress panel says about one source. */
export function describeRun(run: IngestionRun, now = new Date()): string {
  if (run.status === 'skipped') {
    return run.nextRunAt
      ? `Limite da fonte: disponível ${formatWhen(run.nextRunAt, now)}`
      : 'Pulada (limite da fonte)'
  }
  if (isQueued(run)) return 'Na fila'
  if (run.status === 'running') {
    return run.processed > 0
      ? `${run.stage} · ${plural(run.processed, 'vaga analisada', 'vagas analisadas')}`
      : (run.stage ?? 'Buscando…')
  }
  const { created, fetched, failed } = run.stats
  // A source can fail midway (one company of many): what came before was saved.
  const partial = run.status === 'failed' && fetched > failed
  if (run.status === 'failed' && !partial) {
    return 'Não foi possível buscar agora. Tente mais tarde.'
  }
  const news = created > 0 ? plural(created, 'nova', 'novas') : 'nenhuma nova'
  const summary = `${news} · ${plural(fetched, 'vaga analisada', 'vagas analisadas')}`
  return partial ? `Buscou só uma parte: ${summary}` : summary
}

/** 0–1: finished sources count fully, the current one a little (it shows it is moving). */
export function batchProgress(batch: SearchBatch): number {
  if (batch.runs.length === 0 || batch.status === 'finished') return 1
  const done = batch.runs.filter(isDone).length
  const current = batch.runs.some((run) => run.status === 'running' && !isQueued(run)) ? 0.35 : 0
  return Math.min(1, (done + current) / batch.runs.length)
}

export function batchTotals(batch: SearchBatch) {
  const sum = (key: 'created' | 'fetched' | 'filtered') =>
    batch.runs.reduce((total, run) => total + run.stats[key], 0)
  return {
    created: sum('created'),
    fetched: sum('fetched'),
    filtered: sum('filtered'),
    done: batch.runs.filter(isDone).length,
    total: batch.runs.length,
    failed: batch.runs.filter((run) => run.status === 'failed').length,
  }
}

/** The source being fetched now, if any. */
export const currentRun = (batch: SearchBatch) =>
  batch.runs.find((run) => run.status === 'running' && !isQueued(run))
