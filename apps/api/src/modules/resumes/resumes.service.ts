import {
  type GenerateResumeInput,
  type ListResumesQuery,
  type Resume,
  type ResumeListResponse,
  type ResumeSummary,
  resumeContentSchema,
  resumeCorrectionSchema,
} from '@rumo/contracts'
import { z } from 'zod'
import type { Prisma } from '../../infra/prisma.js'
import { NotFoundError } from '../../shared/errors.js'
import { AiInvalidOutputError } from '../ai/ai.errors.js'
import type { AiConnectionsService } from '../ai/ai-connections.service.js'
import type { UsersService } from '../identity/users.service.js'
import type { JobsService } from '../jobs/jobs.service.js'
import type { ProfileService } from '../profile/profile.service.js'
import { readList } from '../profile/profile.service.js'
import { aiResumeSchema, assembleResume } from './domain/assemble.js'
import {
  RESUME_JSON_SCHEMA,
  RESUME_MAX_OUTPUT_TOKENS,
  resumeInput,
  resumeInstructions,
} from './domain/prompt.js'
import { ProfileIncompleteError, ResumeInProgressError } from './resumes.errors.js'

type Deps = {
  prisma: Prisma
  profile: Pick<ProfileService, 'get'>
  users: Pick<UsersService, 'nameOf'>
  jobs: Pick<JobsService, 'getForUser'>
  ai: Pick<AiConnectionsService, 'generate'>
  now?: () => Date
}

/** Every column but the content (lists don't need it). */
const summarySelect = {
  id: true,
  jobId: true,
  jobTitle: true,
  companyName: true,
  language: true,
  provider: true,
  model: true,
  inputTokens: true,
  outputTokens: true,
  costUsd: true,
  createdAt: true,
} as const

type SummaryRow = {
  id: string
  jobId: string | null
  jobTitle: string
  companyName: string
  language: ResumeSummary['language']
  provider: ResumeSummary['provider']
  model: string
  inputTokens: number
  outputTokens: number
  costUsd: number | null
  createdAt: Date
}

const toSummary = (row: SummaryRow): ResumeSummary => ({
  ...row,
  createdAt: row.createdAt.toISOString(),
})

const toResume = (
  row: SummaryRow & { content: unknown; notes: unknown; corrections: unknown },
): Resume => ({
  ...toSummary(row),
  content: resumeContentSchema.parse(row.content),
  notes: readList(z.string(), row.notes),
  corrections: readList(resumeCorrectionSchema, row.corrections),
})

/** Prisma's foreign key violation: the row points to something that no longer exists. */
const isMissingReference = (error: unknown) =>
  typeof error === 'object' && error !== null && 'code' in error && error.code === 'P2003'

/**
 * Resumes tailored to a job: the AI (the user's own key) selects and rephrases the profile in the
 * job's language, and `assembleResume` keeps only what the profile supports. Each generation is
 * saved as a new version.
 */
export class ResumesService {
  private readonly now: () => Date
  /** Generations in progress (user + job). In memory: enough while the API is one process. */
  private readonly generating = new Set<string>()

  constructor(private readonly deps: Deps) {
    this.now = deps.now ?? (() => new Date())
  }

  /** Generates a new version; refuses while another one for the same job is being generated. */
  async generate(userId: string, input: GenerateResumeInput): Promise<Resume> {
    const key = `${userId}:${input.jobId}`
    if (this.generating.has(key)) throw new ResumeInProgressError()
    this.generating.add(key)
    try {
      return await this.generateVersion(userId, input)
    } finally {
      this.generating.delete(key)
    }
  }

  private async generateVersion(userId: string, input: GenerateResumeInput): Promise<Resume> {
    const [savedProfile, accountName, job] = await Promise.all([
      this.deps.profile.get(userId),
      this.deps.users.nameOf(userId),
      this.deps.jobs.getForUser(userId, input.jobId),
    ])
    // The Perfil screen shows the account's name until the user saves another one: same here.
    const profile = { ...savedProfile, fullName: savedProfile.fullName ?? accountName }
    if (profile.experiences.length === 0) throw new ProfileIncompleteError()

    const now = this.now()
    const generated = await this.deps.ai.generate(userId, {
      instructions: resumeInstructions(input.language),
      input: resumeInput(
        profile,
        {
          title: job.title,
          company: job.company.name,
          skills: job.skills,
          description: job.description,
        },
        now,
      ),
      schema: RESUME_JSON_SCHEMA,
      maxOutputTokens: RESUME_MAX_OUTPUT_TOKENS,
    })
    const answer = aiResumeSchema.safeParse(generated.output)
    if (!answer.success) throw new AiInvalidOutputError('unexpected shape')

    const { content, notes, corrections } = assembleResume(profile, answer.data, {
      language: input.language,
      jobSkills: job.skills,
      now,
    })
    const data = {
      userId,
      jobTitle: job.title,
      companyName: job.company.name,
      language: input.language,
      content,
      notes,
      corrections,
      provider: generated.provider,
      model: generated.model,
      inputTokens: generated.usage.inputTokens,
      outputTokens: generated.usage.outputTokens,
      costUsd: generated.costUsd,
    }
    try {
      return toResume(await this.deps.prisma.resume.create({ data: { ...data, jobId: job.id } }))
    } catch (error) {
      if (!isMissingReference(error)) throw error
      // The job was deleted while the AI worked: the resume is already paid for, so it is kept
      // without the job, as happens to resumes whose job is deleted later.
      return toResume(await this.deps.prisma.resume.create({ data: { ...data, jobId: null } }))
    }
  }

  /** The user's resumes, newest first (optionally only a job's versions). */
  async list(userId: string, query: ListResumesQuery): Promise<ResumeListResponse> {
    const rows = await this.deps.prisma.resume.findMany({
      where: { userId, ...(query.jobId && { jobId: query.jobId }) },
      orderBy: { createdAt: 'desc' },
      select: summarySelect,
      take: 200,
    })
    return { items: rows.map(toSummary) }
  }

  async get(userId: string, id: string): Promise<Resume> {
    const row = await this.deps.prisma.resume.findFirst({ where: { id, userId } })
    if (!row) throw new NotFoundError('Resume')
    return toResume(row)
  }

  async remove(userId: string, id: string): Promise<void> {
    const { count } = await this.deps.prisma.resume.deleteMany({ where: { id, userId } })
    if (count === 0) throw new NotFoundError('Resume')
  }
}
