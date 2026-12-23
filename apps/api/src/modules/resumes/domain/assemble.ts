import type { Profile, ResumeContent, ResumeCorrection, ResumeLanguage } from '@rumo/contracts'
import { z } from 'zod'
import {
  findInvention,
  numberSet,
  practicedTechnologies,
  seniorityChange,
  seniorityInvention,
  senioritySet,
  technologySet,
  type Violation,
} from './facts.js'
import { experienceSources, sortExperiences, yearsOfExperience } from './sources.js'
import {
  type Translation,
  translateDegree,
  translateField,
  translateSpokenLanguage,
} from './translations.js'

/**
 * The AI's answer, read leniently: a missing or malformed part is treated as empty (and the
 * profile's own text is used), instead of failing a generation the user already paid for.
 */
export const aiResumeSchema = z.object({
  headline: z.string().catch(''),
  summary: z.string().catch(''),
  experiences: z
    .array(
      z.object({
        id: z.string(),
        title: z.string(),
        highlights: z.array(z.object({ source: z.number().int(), text: z.string() })),
      }),
    )
    .catch([]),
  projects: z.array(z.object({ id: z.string(), description: z.string() })).catch([]),
  notes: z.array(z.string()).catch([]),
})
export type AiResume = z.infer<typeof aiResumeSchema>

export type AssembledResume = {
  content: ResumeContent
  notes: string[]
  corrections: ResumeCorrection[]
}

const MAX_HIGHLIGHTS = 6
const MAX_NOTES = 6

/** Single spaces, trimmed, capped. */
function clean(text: string, max: number): string {
  return text.replace(/\s+/g, ' ').trim().slice(0, max)
}

const textOrNull = (text: string | null | undefined) => (text?.trim() ? text.trim() : null)

const byId = <T extends { id: string }>(items: T[]) => new Map(items.map((item) => [item.id, item]))

/**
 * Builds the resume from the profile and the AI's answer. Facts (companies, dates, schools,
 * degrees, languages, certificates, contacts) come from the profile; the AI's text is kept only
 * when every number, technology and seniority in it is in the profile text it rewrites.
 * Otherwise the profile's text goes in its place and a correction tells the user what was
 * discarded.
 */
export function assembleResume(
  profile: Profile,
  ai: AiResume,
  { language, jobSkills, now }: { language: ResumeLanguage; jobSkills: string[]; now: Date },
): AssembledResume {
  const corrections: ResumeCorrection[] = []
  /** What the user should know besides the AI's own notes (in Portuguese, like them). */
  const warnings: string[] = []
  const years = yearsOfExperience(profile, now)

  /** Keeps `rewritten`, or records why not and falls back to `original`. */
  function checked(
    section: ResumeCorrection['section'],
    rewritten: string,
    original: string | null,
    violation: Violation | null,
  ): string | null {
    if (!violation) return rewritten
    corrections.push({ section, rejected: rewritten, replacement: original, ...violation })
    return original
  }

  // Technologies the user may claim in general texts: the ones they have experience with, the
  // ones used in their jobs, and the ones in their projects and texts, except those they marked
  // as "learning" or "want to learn" or only say they study ("Estudando Kafka" is not experience).
  const usedAtWork = new Set<string>(profile.experiences.flatMap((entry) => entry.skills))
  const studying = new Set<string>(
    profile.skills
      .filter((entry) => entry.level !== 'experienced' && !usedAtWork.has(entry.skill))
      .map((entry) => entry.skill),
  )
  const claimable = new Set<string>([
    ...profile.skills.filter((entry) => entry.level === 'experienced').map((entry) => entry.skill),
    ...usedAtWork,
    ...[
      ...profile.projects.flatMap((entry) => entry.skills),
      ...practicedTechnologies(profile.headline, profile.about),
    ].filter((skill) => !studying.has(skill)),
  ])

  // The seniority the profile shows (its titles, headline and about).
  const profileSeniority = senioritySet(
    [profile.headline, ...profile.experiences.map((entry) => entry.title)],
    [profile.about],
  )

  // Headline: the profile's, translated/adapted.
  let headline = textOrNull(profile.headline)
  const aiHeadline = clean(ai.headline, 220)
  if (headline && aiHeadline) {
    headline = checked(
      'headline',
      aiHeadline,
      headline,
      seniorityChange(headline, aiHeadline) ??
        findInvention(aiHeadline, {
          numbers: numberSet(headline, years?.toString()),
          technologies: claimable,
        }),
    )
  }

  // Summary: sentence by sentence, any number from the profile (or the years of experience).
  const profileNumbers = numberSet(
    profile.headline,
    profile.about,
    years?.toString(),
    ...profile.experiences.flatMap((entry) => [entry.title, ...experienceSources(entry)]),
    ...profile.projects.map((entry) => entry.description),
  )
  const sentences = clean(ai.summary, 1_500)
    .split(/(?<=[.!?])\s+/)
    .filter(Boolean)
    .filter(
      (sentence) =>
        checked(
          'summary',
          sentence,
          null,
          seniorityInvention(sentence, profileSeniority) ??
            findInvention(sentence, { numbers: profileNumbers, technologies: claimable }),
        ) !== null,
    )
  const summary = sentences.length > 0 ? sentences.join(' ') : null

  // Experiences: every one, most recent first, with the bullets the AI picked.
  const aiExperiences = byId(ai.experiences)
  const experiences = sortExperiences(profile.experiences).map((experience) => {
    const answer = aiExperiences.get(experience.id)
    const sources = experienceSources(experience)
    const allowedTechnologies = new Set<string>(experience.skills)

    const aiTitle = answer ? clean(answer.title, 100) : ''
    const title = aiTitle
      ? (checked(
          'experience',
          aiTitle,
          experience.title,
          seniorityChange(experience.title, aiTitle) ??
            findInvention(aiTitle, {
              numbers: numberSet(experience.title),
              technologies: new Set([...allowedTechnologies, ...technologySet(experience.title)]),
            }),
        ) ?? experience.title)
      : experience.title

    const used = new Set<number>()
    const highlights: string[] = []
    for (const bullet of answer?.highlights ?? []) {
      const source = sources[bullet.source]
      const text = clean(bullet.text, 400)
      // A bullet must rewrite an existing item, once: otherwise it has no fact behind it.
      if (source === undefined || used.has(bullet.source) || !text) continue
      used.add(bullet.source)
      const kept = checked(
        'experience',
        text,
        source,
        seniorityInvention(text, senioritySet([experience.title], [source])) ??
          findInvention(text, {
            numbers: numberSet(source),
            technologies: new Set([...allowedTechnologies, ...technologySet(source)]),
          }),
      )
      if (kept) highlights.push(kept)
      if (highlights.length === MAX_HIGHLIGHTS) break
    }

    // The AI wrote nothing usable for this experience: the profile's own text, never an empty job.
    if (highlights.length === 0) {
      const own = experience.highlights.length > 0 ? experience.highlights : sources
      highlights.push(...own.slice(0, MAX_HIGHLIGHTS))
      const where = `"${experience.title}" (${experience.company})`
      warnings.push(
        own.length > 0
          ? `A IA não escreveu itens para ${where}: entrou o texto do seu Perfil, como está lá.`
          : `${where} ficou sem itens: conte no Perfil o que você fez nessa experiência.`,
      )
    }

    return {
      title,
      company: experience.company,
      location: experience.location,
      workMode: experience.workMode,
      startDate: experience.startDate,
      endDate: experience.endDate,
      highlights,
    }
  })

  // Projects: only the ones the AI chose, in its order.
  const projectsById = byId(profile.projects)
  const seenProjects = new Set<string>()
  const projects = ai.projects.flatMap((entry) => {
    const project = projectsById.get(entry.id)
    if (!project || seenProjects.has(project.id)) return []
    seenProjects.add(project.id)
    const original = textOrNull(project.description)
    const text = clean(entry.description, 600)
    const description = text
      ? checked(
          'project',
          text,
          original,
          seniorityInvention(text, senioritySet([], [project.name, original])) ??
            findInvention(text, {
              numbers: numberSet(original),
              technologies: new Set([...project.skills, ...technologySet(original)]),
            }),
        )
      : original
    return [{ name: project.name, description, url: project.url }]
  })

  // Education and languages: the profile's own, translated by table (never by the AI).
  const untranslated: string[] = []
  const inResumeLanguage = (
    translate: (text: string, language: ResumeLanguage) => Translation,
    original: string,
  ) => {
    const { text, known } = translate(original, language)
    // The profile is written in Portuguese: only an English resume can end up mixing languages.
    if (!known && language === 'en') untranslated.push(original)
    return text
  }
  const education = profile.education.map((entry) => ({
    institution: entry.institution,
    degree: entry.degree && inResumeLanguage(translateDegree, entry.degree),
    field: entry.field && inResumeLanguage(translateField, entry.field),
    startDate: entry.startDate,
    endDate: entry.endDate,
  }))
  const languages = profile.languages.map((entry) => ({
    language: inResumeLanguage(translateSpokenLanguage, entry.language),
    level: entry.level,
  }))
  if (untranslated.length > 0) {
    const terms = [...new Set(untranslated)].map((text) => `"${text}"`).join(', ')
    warnings.push(`O Rumo não tem tradução para ${terms}: foi como está no seu Perfil.`)
  }

  return {
    content: {
      fullName: profile.fullName,
      headline,
      location: profile.location,
      contact: profile.contact,
      summary,
      experiences,
      skills: resumeSkills(profile, jobSkills),
      projects,
      education,
      certifications: profile.certifications.map((entry) => ({
        name: entry.name,
        issuer: entry.issuer,
        issuedAt: entry.issuedAt,
        url: entry.url,
      })),
      languages,
    },
    notes: [
      ...warnings,
      ...ai.notes
        .map((note) => clean(note, 400))
        .filter(Boolean)
        .slice(0, MAX_NOTES),
    ],
    corrections,
  }
}

/** Recruiters read 10 to 20 skills; a longer list hides the ones the job asks for. */
export const MAX_SKILLS = 15

/**
 * The technologies the user has experience with (never "learning" or "want to learn"), at most
 * {@link MAX_SKILLS}: the ones the job asks for first (in the job's order), then the ones used in
 * the most recent jobs, then the rest in the profile's order.
 */
export function resumeSkills(profile: Profile, jobSkills: string[]): string[] {
  const experienced = profile.skills
    .filter((entry) => entry.level === 'experienced')
    .map((entry) => entry.skill as string)
  const mine = new Set(experienced)
  const usedAtWork = sortExperiences(profile.experiences)
    .flatMap((entry) => entry.skills as string[])
    .filter((skill) => mine.has(skill))
  const ranked = new Set([
    ...jobSkills.filter((skill) => mine.has(skill)),
    ...usedAtWork,
    ...experienced,
  ])
  return [...ranked].slice(0, MAX_SKILLS)
}
