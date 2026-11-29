import type { StorageLevel } from '@rumo/contracts'

const UNITS = ['B', 'kB', 'MB', 'GB']

/** 1024-based, like the Supabase dashboard: "464 kB", "1,6 MB", "500 MB". */
export function formatBytes(bytes: number): string {
  let value = Math.max(0, bytes)
  let unit = 0
  while (value >= 1024 && unit < UNITS.length - 1) {
    value /= 1024
    unit++
  }
  const digits = unit > 0 && value < 10 ? 1 : 0
  return `${value.toLocaleString('pt-BR', { maximumFractionDigits: digits })} ${UNITS[unit]}`
}

/** 0–100, never above 100 (the bar is full). */
export function usagePercent(used: number, limit: number): number {
  return Math.min(100, Math.max(0, (used / limit) * 100))
}

export function formatPercent(percent: number): string {
  return `${percent.toLocaleString('pt-BR', { maximumFractionDigits: percent < 10 ? 1 : 0 })}%`
}

/** Rough numbers read better: "cerca de 25 mil", "cerca de 1,2 mil", "830". */
export function formatApproxCount(count: number): string {
  if (count < 1000) return count.toLocaleString('pt-BR')
  const thousands = count / 1000
  const digits = thousands < 10 ? 1 : 0
  return `cerca de ${thousands.toLocaleString('pt-BR', { maximumFractionDigits: digits })} mil`
}

/** Bar colour per level (tokens, so it follows the theme). */
export const LEVEL_BAR_CLASS: Record<StorageLevel, string> = {
  ok: 'bg-primary',
  warning: 'bg-warning',
  critical: 'bg-destructive',
}

export const TABLE_LABELS: Record<string, string> = {
  raw_job_postings: 'Conteúdo original das fontes',
  jobs: 'Vagas',
  job_listings: 'Origem de cada vaga',
  feed_jobs: 'Vagas por busca',
  companies: 'Empresas',
  ingestion_runs: 'Histórico de execuções',
  source_feeds: 'Buscas salvas',
  user_jobs: 'Minhas vagas',
  users: 'Usuários',
  job_sources: 'Fontes',
  _prisma_migrations: 'Migrations',
}
