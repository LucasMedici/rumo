import { z } from 'zod'
import { searchLocations } from './job-enums.ts'
import { httpUrlSchema, senioritySchema, workModeSchema } from './jobs.ts'
import { skillSlugSchema } from './skills.ts'

// The profile is the user's career data, edited section by section like a LinkedIn profile, and
// the base of the generated resumes (which may only rephrase and select from it, never invent).

/** How well the user knows a technology. Not in the profile = doesn't know it. */
export const skillLevels = ['experienced', 'learning', 'want_to_learn'] as const
export const skillLevelSchema = z.enum(skillLevels)
export type SkillLevel = z.infer<typeof skillLevelSchema>

export const profileSkillSchema = z.object({ skill: skillSlugSchema, level: skillLevelSchema })
export type ProfileSkill = z.infer<typeof profileSkillSchema>

/** Spoken languages ("Inglês: avançado"). */
export const languageLevels = ['basic', 'intermediate', 'advanced', 'fluent', 'native'] as const
export const languageLevelSchema = z.enum(languageLevels)
export type LanguageLevel = z.infer<typeof languageLevelSchema>

/** A month like "2024-03" (resumes show month and year). */
export const yearMonthSchema = z
  .string()
  .regex(/^\d{4}-(0[1-9]|1[0-2])$/, { message: 'Use the YYYY-MM format' })

const text = (max: number) => z.string().trim().max(max)
const optionalText = (max: number) => text(max).nullable()
const link = httpUrlSchema.max(500).nullable()
/** Technologies used in an experience or project (only catalog ones, each once). */
const usedSkills = z
  .array(skillSlugSchema)
  .max(30)
  .refine((skills) => new Set(skills).size === skills.length, {
    message: 'Each technology can appear only once',
  })

/** A list whose items have unique ids (the web creates them with `crypto.randomUUID()`). */
function listOf<T extends z.ZodType<{ id: string }>>(item: T, max: number) {
  return z
    .array(item)
    .max(max)
    .refine((items) => new Set(items.map((entry) => entry.id)).size === items.length, {
      message: 'Repeated item id',
    })
}

/** Start/end in order; `endDate` null = "até o momento". */
function datesInOrder(value: { startDate: string | null; endDate: string | null }) {
  return !value.startDate || !value.endDate || value.startDate <= value.endDate
}
const datesMessage = { message: 'The end date comes before the start date', path: ['endDate'] }

export const profileContactSchema = z.object({
  email: z.email().max(200).nullable().default(null),
  phone: optionalText(40).default(null),
  linkedinUrl: link.default(null),
  githubUrl: link.default(null),
  websiteUrl: link.default(null),
})
export type ProfileContact = z.infer<typeof profileContactSchema>

export const experienceSchema = z
  .object({
    id: z.uuid(),
    title: text(100).min(1),
    company: text(100).min(1),
    location: optionalText(100),
    workMode: workModeSchema.nullable(),
    startDate: yearMonthSchema,
    /** null = current job. */
    endDate: yearMonthSchema.nullable(),
    description: optionalText(2_000),
    /** Achievements and responsibilities, one per resume bullet. */
    highlights: z.array(text(300).min(1)).max(20),
    skills: usedSkills,
  })
  .refine(datesInOrder, datesMessage)
export type Experience = z.infer<typeof experienceSchema>

export const educationSchema = z
  .object({
    id: z.uuid(),
    institution: text(150).min(1),
    /** "Bacharelado", "MBA", "Tecnólogo"… */
    degree: optionalText(100),
    /** "Ciência da Computação" */
    field: optionalText(100),
    startDate: yearMonthSchema.nullable(),
    endDate: yearMonthSchema.nullable(),
    description: optionalText(1_000),
  })
  .refine(datesInOrder, datesMessage)
export type Education = z.infer<typeof educationSchema>

export const certificationSchema = z.object({
  id: z.uuid(),
  name: text(150).min(1),
  issuer: optionalText(100),
  issuedAt: yearMonthSchema.nullable(),
  url: link,
})
export type Certification = z.infer<typeof certificationSchema>

export const projectSchema = z.object({
  id: z.uuid(),
  name: text(100).min(1),
  description: optionalText(1_000),
  url: link,
  skills: usedSkills,
})
export type Project = z.infer<typeof projectSchema>

export const spokenLanguageSchema = z.object({
  id: z.uuid(),
  /** Free text ("Inglês", "Espanhol"). */
  language: text(50).min(1),
  level: languageLevelSchema,
})
export type SpokenLanguage = z.infer<typeof spokenLanguageSchema>

/** Every field of the profile. Each section of the screen saves its own fields (PATCH). */
const profileFieldsSchema = z.object({
  // Header
  fullName: optionalText(100),
  /** One line under the name ("Engenheiro de Software Backend · Node.js e TypeScript"). */
  headline: optionalText(220),
  /** Where the user lives ("São Paulo, Brasil"). */
  location: optionalText(100),
  contact: profileContactSchema,
  // About
  about: optionalText(2_600),
  // Career
  experiences: listOf(experienceSchema, 30),
  education: listOf(educationSchema, 10),
  certifications: listOf(certificationSchema, 30),
  projects: listOf(projectSchema, 20),
  languages: listOf(spokenLanguageSchema, 10).refine(
    (items) =>
      new Set(items.map((entry) => entry.language.toLocaleLowerCase('pt-BR'))).size ===
      items.length,
    { message: 'Each language can appear only once' },
  ),
  // Technologies
  skills: z
    .array(profileSkillSchema)
    .max(200)
    .refine((skills) => new Set(skills.map((entry) => entry.skill)).size === skills.length, {
      message: 'Each technology can appear only once',
    }),
  // What the user is looking for (the base of the Match Score)
  targetSeniorities: z.array(senioritySchema).max(10),
  locations: z.array(z.enum(searchLocations)).max(searchLocations.length),
  workModes: z.array(workModeSchema).max(3),
  /** Roles of interest, free text ("Backend", "FDE", "AI Engineer"). */
  targetRoles: z.array(text(60).min(1)).max(10),
  /** Companies whose jobs never show up (e.g. AI-training gig platforms). */
  blockedCompanies: z.array(text(80).min(1)).max(50),
})

/**
 * PATCH /profile — only the fields sent change, so each section saves its own (no defaults here:
 * a missing field must never overwrite a saved one).
 */
export const updateProfileSchema = profileFieldsSchema
  .partial()
  .refine((input) => Object.values(input).some((value) => value !== undefined), {
    message: 'Nothing to update',
  })
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>

/** GET /profile — empty fields until the user fills them in. */
export const profileSchema = profileFieldsSchema.extend({
  updatedAt: z.iso.datetime().nullable(),
})
export type Profile = z.infer<typeof profileSchema>
