import {
  type Profile,
  type SearchLocation,
  type SkillSlug,
  skillSlugs,
  type UpdateProfileInput,
} from '@rumo/contracts'
import type { Prisma } from '../../infra/prisma.js'
import { normalizeCompanyName } from '../jobs/domain/company-name.js'
import type { MatchProfile } from '../scoring/match/match-score.js'

const known = new Set<string>(skillSlugs)

/** The user's profile: technologies with a level and what they are looking for. */
export class ProfileService {
  constructor(private readonly prisma: Prisma) {}

  /** The profile, or an empty one when the user hasn't filled it in yet. */
  async get(userId: string): Promise<Profile> {
    const [profile, skills] = await Promise.all([
      this.prisma.userProfile.findUnique({ where: { userId } }),
      this.prisma.userSkill.findMany({ where: { userId }, orderBy: { createdAt: 'asc' } }),
    ])
    return {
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

  /** Saves the whole profile at once (the technologies replace the previous list). */
  async update(userId: string, input: UpdateProfileInput): Promise<Profile> {
    const preferences = {
      targetSeniorities: input.targetSeniorities,
      locations: input.locations,
      workModes: input.workModes,
      targetRoles: input.targetRoles,
      blockedCompanies: input.blockedCompanies,
    }
    await this.prisma.$transaction(async (tx) => {
      await tx.userProfile.upsert({
        where: { userId },
        create: { userId, ...preferences },
        update: preferences,
      })
      await tx.userSkill.deleteMany({ where: { userId } })
      if (input.skills.length > 0) {
        await tx.userSkill.createMany({
          data: input.skills.map((entry) => ({ userId, skill: entry.skill, level: entry.level })),
        })
      }
    })
    return this.get(userId)
  }
}
