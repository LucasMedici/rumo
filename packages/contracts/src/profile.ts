import { z } from 'zod'
import { searchLocations } from './job-enums.ts'
import { senioritySchema, workModeSchema } from './jobs.ts'
import { skillSlugSchema } from './skills.ts'

/** How well the user knows a technology. Not in the profile = doesn't know it. */
export const skillLevels = ['experienced', 'learning', 'want_to_learn'] as const
export const skillLevelSchema = z.enum(skillLevels)
export type SkillLevel = z.infer<typeof skillLevelSchema>

export const profileSkillSchema = z.object({ skill: skillSlugSchema, level: skillLevelSchema })
export type ProfileSkill = z.infer<typeof profileSkillSchema>

/** PUT /profile — the whole profile at once (technologies replace the previous list). */
export const updateProfileSchema = z.object({
  skills: z
    .array(profileSkillSchema)
    .max(200)
    .refine((skills) => new Set(skills.map((entry) => entry.skill)).size === skills.length, {
      message: 'Each technology can appear only once',
    }),
  targetSeniorities: z.array(senioritySchema).max(10),
  locations: z.array(z.enum(searchLocations)).max(searchLocations.length),
  workModes: z.array(workModeSchema).max(3),
  /** Roles of interest, free text ("Backend", "FDE", "AI Engineer"). */
  targetRoles: z.array(z.string().trim().min(1).max(60)).max(10),
  /** Companies whose jobs never show up (e.g. AI-training gig platforms). */
  blockedCompanies: z.array(z.string().trim().min(1).max(80)).max(50).default([]),
})
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>

/** GET /profile — empty lists until the user fills it in. */
export const profileSchema = updateProfileSchema.extend({
  updatedAt: z.iso.datetime().nullable(),
})
export type Profile = z.infer<typeof profileSchema>
