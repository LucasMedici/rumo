import {
  type GenerateResumeInput,
  type ListResumesQuery,
  type Resume,
  type ResumeCheck,
  type ResumeListResponse,
  type ResumeSummary,
  resumeContentSchema,
  resumeCorrectionSchema,
  type UpdateResumeInput,
} from '@rumo/contracts'
import { z } from 'zod'
import { Prisma as PrismaNamespace } from '../../generated/prisma/client.js'
import type { Prisma } from '../../infra/prisma.js'
import { NotFoundError } from '../../shared/errors.js'
import { AiInvalidOutputError } from '../ai/ai.errors.js'
import type { AiConnectionsService } from '../ai/ai-connections.service.js'
import type { UsersService } from '../identity/users.service.js'
import type { JobsService } from '../jobs/jobs.service.js'
import type { ProfileService } from '../profile/profile.service.js'
import { readList } from '../profile/profile.service.js'
import { aiResumeSchema, assembleResume } from './domain/assemble.js'
import { checkEditedResume } from './domain/check.js'
import {
  RESUME_JSON_SCHEMA,
  RESUME_MAX_OUTPUT_TOKENS,
  resumeInput,
  resumeInstructions,
} from './domain/prompt.js'
import { renderResumePdf } from './resume-pdf.js'
import {
  ProfileIncompleteError,
  ResumeInProgressError,
  ResumeNotFinalizedError,
  ResumeWithoutNameError,
} from './resumes.errors.js'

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
  finalizedAt: true,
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
  finalizedAt: Date | null
}

type ResumeRow = SummaryRow & {
  content: unknown
  originalContent: unknown
  notes: unknown
  corrections: unknown
}

const toSummary = (row: SummaryRow): ResumeSummary => ({
  ...row,
  createdAt: row.createdAt.toISOString(),
  finalizedAt: row.finalizedAt?.toISOString() ?? null,
})

const toResume = ({ originalContent, ...row }: ResumeRow): Resume => ({
  ...toSummary(row),
  edited: originalContent !== null,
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
    return toResume(await this.find(userId, id))
  }

  /** Saves the user's version (a draft again). What was generated is kept from the first edit on. */
  async update(userId: string, id: string, { content }: UpdateResumeInput): Promise<Resume> {
    const row = await this.find(userId, id)
    return this.change(userId, id, {
      content,
      finalizedAt: null,
      ...(row.originalContent === null && {
        originalContent: row.content as PrismaNamespace.InputJsonValue,
      }),
    })
  }

  /** Back to what was generated; the user's changes are lost. */
  async restore(userId: string, id: string): Promise<Resume> {
    const row = await this.find(userId, id)
    if (row.originalContent === null) return toResume(row)
    return this.change(userId, id, {
      content: row.originalContent as PrismaNamespace.InputJsonValue,
      originalContent: PrismaNamespace.DbNull,
      finalizedAt: null,
    })
  }

  /** What the user wrote that the profile doesn't have (nothing for a resume never edited). */
  async check(userId: string, id: string): Promise<ResumeCheck> {
    const [row, profile] = await Promise.all([this.find(userId, id), this.deps.profile.get(userId)])
    if (row.originalContent === null) return { warnings: [] }
    const warnings = checkEditedResume(
      profile,
      resumeContentSchema.parse(row.content),
      resumeContentSchema.parse(row.originalContent),
      { language: row.language, now: this.now() },
    )
    return { warnings }
  }

  async finalize(userId: string, id: string): Promise<Resume> {
    const resume = await this.get(userId, id)
    if (!resume.content.fullName) throw new ResumeWithoutNameError()
    return this.change(userId, id, { finalizedAt: this.now() })
  }

  /** The finalized resume as a PDF. */
  async pdf(userId: string, id: string): Promise<Buffer> {
    const resume = await this.get(userId, id)
    if (resume.finalizedAt === null) throw new ResumeNotFinalizedError()
    const title = [resume.content.fullName, resume.jobTitle].filter(Boolean).join(' - ')
    return renderResumePdf(resume.content, { language: resume.language, title })
  }

  private async find(userId: string, id: string): Promise<ResumeRow> {
    const row = await this.deps.prisma.resume.findFirst({ where: { id, userId } })
    if (!row) throw new NotFoundError('Resume')
    return row
  }

  private async change(
    userId: string,
    id: string,
    data: PrismaNamespace.ResumeUpdateManyMutationInput,
  ): Promise<Resume> {
    const { count } = await this.deps.prisma.resume.updateMany({
      where: { id, userId },
      data,
    })
    if (count === 0) throw new NotFoundError('Resume')
    return this.get(userId, id)
  }

  async remove(userId: string, id: string): Promise<void> {
    const { count } = await this.deps.prisma.resume.deleteMany({ where: { id, userId } })
    if (count === 0) throw new NotFoundError('Resume')
  }
}
