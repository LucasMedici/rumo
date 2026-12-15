import { z } from 'zod'
import { boardIdSchema } from './company-boards.ts'
import { searchLocations, seniorities, workModes } from './job-enums.ts'

// ─── Sources ─────────────────────────────────────────────────────────────────────────────

export const sourceKeys = [
  'himalayas',
  'company-boards',
  'remotive',
  'jobicy',
  'github-issues',
] as const
export const sourceKeySchema = z.enum(sourceKeys)
export type SourceKey = z.infer<typeof sourceKeySchema>

/** Active Brazilian community job repositories (checked 2026-11-27; stale repos left out). */
export const githubJobRepos = [
  'backend-br/vagas',
  'frontendbr/vagas',
  'CocoaHeadsBrasil/vagas',
  'dotnetdevbr/vagas',
] as const

/** Remotive: no options (its API ignores search and category; the criteria filter the jobs). */
export const remotiveOptionsSchema = z.object({})
export type RemotiveOptions = z.infer<typeof remotiveOptionsSchema>

/**
 * Company career sites: every company the user has active in "Empresas" (new ones included), or
 * only some of them. Searches saved before stage 4.5 have `boards` only: they are "selected".
 */
export const companyBoardsOptionsSchema = z
  .object({
    mode: z.enum(['all', 'selected']).default('selected'),
    boards: z.array(boardIdSchema).max(500).default([]),
  })
  .refine((options) => options.mode === 'all' || options.boards.length > 0, {
    message: 'Choose at least one company',
    path: ['boards'],
  })
export type CompanyBoardsOptions = z.infer<typeof companyBoardsOptionsSchema>

/** Himalayas: no options (always asks for jobs open to people in Brazil). */
export const himalayasOptionsSchema = z.object({})
export type HimalayasOptions = z.infer<typeof himalayasOptionsSchema>

/** Jobicy: no options (always asks for the week's jobs open to Latin America). */
export const jobicyOptionsSchema = z.object({})
export type JobicyOptions = z.infer<typeof jobicyOptionsSchema>

export const githubIssuesOptionsSchema = z.object({
  repos: z
    .array(z.enum(githubJobRepos))
    .min(1)
    .max(githubJobRepos.length)
    .default([...githubJobRepos]),
})
export type GithubIssuesOptions = z.infer<typeof githubIssuesOptionsSchema>

/** A source a search looks in, with its own options. */
export const searchSourceSchema = z.discriminatedUnion('key', [
  z.object({ key: z.literal('himalayas'), options: himalayasOptionsSchema.default({}) }),
  z.object({
    key: z.literal('company-boards'),
    options: companyBoardsOptionsSchema.default({ mode: 'all', boards: [] }),
  }),
  z.object({ key: z.literal('remotive'), options: remotiveOptionsSchema.default({}) }),
  z.object({ key: z.literal('jobicy'), options: jobicyOptionsSchema.default({}) }),
  z.object({
    key: z.literal('github-issues'),
    options: githubIssuesOptionsSchema.default({ repos: [...githubJobRepos] }),
  }),
])
export type SearchSource = z.infer<typeof searchSourceSchema>

// ─── Saved searches ──────────────────────────────────────────────────────────────────────

const term = z.string().trim().min(1).max(60)

/**
 * The same criteria for every source, applied by Rumo after normalization. Empty lists mean
 * "any". Jobs whose seniority or work mode is unknown are kept (we can't tell).
 */
export const searchCriteriaSchema = z.object({
  /** The title must contain ANY of these (accents, case and "(a)" endings ignored). */
  includeTerms: z.array(term).max(40).default([]),
  /** The title must contain NONE of these. */
  excludeTerms: z.array(term).max(80).default([]),
  seniorities: z.array(z.enum(seniorities)).max(seniorities.length).default([]),
  locations: z.array(z.enum(searchLocations)).max(searchLocations.length).default([]),
  workModes: z.array(z.enum(workModes)).max(workModes.length).default([]),
})
export type SearchCriteria = z.infer<typeof searchCriteriaSchema>

const searchName = z.string().trim().min(2).max(80)
const searchSources = z
  .array(searchSourceSchema)
  .min(1, 'Choose at least one source')
  .max(sourceKeys.length)
  .refine((sources) => new Set(sources.map((source) => source.key)).size === sources.length, {
    message: 'Each source can appear only once',
  })

/** POST /searches */
export const createSearchSchema = z.object({
  name: searchName,
  enabled: z.boolean().default(true),
  criteria: searchCriteriaSchema,
  sources: searchSources,
})
export type CreateSearchInput = z.input<typeof createSearchSchema>

/** PATCH /searches/:id */
export const updateSearchSchema = z
  .object({
    name: searchName.optional(),
    enabled: z.boolean().optional(),
    criteria: searchCriteriaSchema.optional(),
    sources: searchSources.optional(),
  })
  .refine((data) => Object.keys(data).length > 0, { message: 'Nothing to update' })
export type UpdateSearchInput = z.input<typeof updateSearchSchema>

export const searchSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  enabled: z.boolean(),
  criteria: searchCriteriaSchema,
  sources: z.array(searchSourceSchema),
  lastRunAt: z.iso.datetime().nullable(),
  /** Jobs this search has found so far. */
  jobCount: z.number().int().nonnegative(),
  createdAt: z.iso.datetime(),
})
export type Search = z.infer<typeof searchSchema>

export const searchListResponseSchema = z.object({ items: z.array(searchSchema) })
export const searchIdParamsSchema = z.object({ id: z.uuid() })

// ─── Runs ("Buscar vagas") ───────────────────────────────────────────────────────────────

export const ingestionRunStatusSchema = z.enum(['running', 'succeeded', 'failed', 'skipped'])
export type IngestionRunStatus = z.infer<typeof ingestionRunStatusSchema>

const count = z.number().int().nonnegative()

export const ingestionStatsSchema = z.object({
  fetched: count,
  created: count,
  updated: count,
  unchanged: count,
  failed: count,
  /** Ignored because they were published too long ago (retention policy). */
  skipped: count.default(0),
  /** Ignored because they matched none of the searches (not stored). */
  filtered: count.default(0),
})
export type IngestionStats = z.infer<typeof ingestionStatsSchema>

/** One source fetched within a batch. */
export const ingestionRunSchema = z.object({
  id: z.uuid(),
  sourceKey: z.string(),
  sourceName: z.string(),
  status: ingestionRunStatusSchema,
  /** What is happening now ("backend-br/vagas · página 2"); null when waiting or done. */
  stage: z.string().nullable(),
  /** Postings analyzed so far. */
  processed: count,
  startedAt: z.iso.datetime(),
  finishedAt: z.iso.datetime().nullable(),
  /** Skipped runs: when the source can be fetched again. */
  nextRunAt: z.iso.datetime().nullable(),
  stats: ingestionStatsSchema,
  error: z.string().nullable(),
})
export type IngestionRun = z.infer<typeof ingestionRunSchema>

/** One click on "Buscar vagas": each source is fetched once for all the chosen searches. */
export const searchBatchSchema = z.object({
  id: z.uuid(),
  status: z.enum(['running', 'finished']),
  searchIds: z.array(z.uuid()),
  startedAt: z.iso.datetime(),
  finishedAt: z.iso.datetime().nullable(),
  /** In execution order. */
  runs: z.array(ingestionRunSchema),
})
export type SearchBatch = z.infer<typeof searchBatchSchema>

/** POST /searches/runs — without `searchIds`, runs every enabled search. */
export const startSearchBatchSchema = z.object({
  searchIds: z.array(z.uuid()).min(1).max(50).optional(),
})
export type StartSearchBatchInput = z.infer<typeof startSearchBatchSchema>

/** GET /searches/runs/latest */
export const latestBatchResponseSchema = z.object({ batch: searchBatchSchema.nullable() })
