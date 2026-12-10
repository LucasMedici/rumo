import {
  certificationSchema,
  educationSchema,
  experienceSchema,
  type Profile,
  profileContactSchema,
  projectSchema,
  type SearchLocation,
  type SkillSlug,
  skillSlugs,
  spokenLanguageSchema,
  type UpdateProfileInput,
} from '@rumo/contracts'
import type { z } from 'zod'
import type { Prisma } from '../../infra/prisma.js'
import { normalizeCompanyName } from '../jobs/domain/company-name.js'
import type { MatchProfile } from '../scoring/match/match-score.js'

const known = new Set<string>(skillSlugs)

const emptyContact = profileContactSchema.parse({})

/**
 * A saved JSON list, item by item: an item that no longer passes the contract (a technology
 * removed from the catalog, a stricter rule) is skipped instead of breaking the whole profile.
 */
export function readList<T>(schema: z.ZodType<T>, value: unknown): T[] {
  if (!Array.isArray(value)) return []
  return value.flatMap((item) => {
    const parsed = schema.safeParse(item)
    return parsed.success ? [parsed.data] : []
  })
}

function readContact(value: unknown) {
  const parsed = profileContactSchema.safeParse(value)
  return parsed.success ? parsed.data : emptyContact
}

/** The user's profile: career data (like LinkedIn), technologies and what they are looking for. */
export class ProfileService {
  constructor(private readonly prisma: Prisma) {}

  /** The profile, or an empty one when the user hasn't filled it in yet. */
  async get(userId: string): Promise<Profile> {
    const [profile, skills] = await Promise.all([
      this.prisma.userProfile.findUnique({ where: { userId } }),
      this.prisma.userSkill.findMany({ where: { userId }, orderBy: { createdAt: 'asc' } }),
    ])
    return {
      fullName: profile?.fullName ?? null,
      headline: profile?.headline ?? null,
      location: profile?.location ?? null,
      contact: readContact(profile?.contact),
      about: profile?.about ?? null,
      experiences: readList(experienceSchema, profile?.experiences),
      education: readList(educationSchema, profile?.education),
      certifications: readList(certificationSchema, profile?.certifications),
      projects: readList(projectSchema, profile?.projects),
      languages: readList(spokenLanguageSchema, profile?.languages),
      // A technology removed from the catalog is ignored (its slug is no longer valid).
      skills: skills
        .filter((entry) => known.has(entry.skill))
        .map((entry) => ({ skill: entry.skill as SkillSlug, level: entry.level })),
      targetSeniorities: profile?.targetSeniorities ?? [],
      locations: (profile?.locations ?? []) as SearchLocation[],
      workModes: profile?.workModes ?? [],
      targetRoles: profile?.targetRoles ?? [],
      blockedCompanies: profile?.blockedCompanies ?? [],
      updatedAt: profile?.updatedAt.toISOString() ?? null,
    }
  }

  /** What the Match Score compares the jobs with. */
  async matchProfile(userId: string): Promise<MatchProfile> {
    const profile = await this.get(userId)
    return {
      skills: new Map(profile.skills.map((entry) => [entry.skill, entry.level])),
      targetSeniorities: profile.targetSeniorities,
      locations: profile.locations,
      workModes: profile.workModes,
      targetRoles: profile.targetRoles,
    }
  }

  /**
   * The companies the user never wants to see, normalized like `companies.normalized_name`
   * ("Mercor, Inc." → "mercor"), so they match the stored jobs and the incoming postings.
   */
  async blockedCompanies(userId: string): Promise<string[]> {
    const profile = await this.prisma.userProfile.findUnique({
      where: { userId },
      select: { blockedCompanies: true },
    })
    return [...new Set((profile?.blockedCompanies ?? []).map(normalizeCompanyName))].filter(Boolean)
  }

  /** Saves only the fields sent: each section of the screen saves its own. */
  async update(userId: string, input: UpdateProfileInput): Promise<Profile> {
    const { skills, ...fields } = input
    await this.prisma.$transaction(async (tx) => {
      // Always touched, so `updatedAt` moves even when only the technologies change.
      await tx.userProfile.upsert({
        where: { userId },
        create: { userId, ...fields },
        update: { ...fields, updatedAt: new Date() },
      })
      if (skills) {
        await tx.userSkill.deleteMany({ where: { userId } })
        if (skills.length > 0) {
          await tx.userSkill.createMany({
            data: skills.map((entry) => ({ userId, skill: entry.skill, level: entry.level })),
          })
        }
      }
    })
    return this.get(userId)
  }
}
