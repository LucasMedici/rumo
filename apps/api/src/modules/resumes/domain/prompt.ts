import { type Profile, type ResumeLanguage, skillName } from '@rumo/contracts'
import { experienceSources, sortExperiences, yearsOfExperience } from './sources.js'

/** The job as the AI sees it. */
export type PromptJob = { title: string; company: string; skills: string[]; description: string }

/** Long descriptions are cut: the start has the role and requirements, and tokens cost money. */
const MAX_DESCRIPTION = 8_000

const LANGUAGE_NAMES: Record<ResumeLanguage, string> = {
  pt: 'Brazilian Portuguese',
  en: 'English',
}

export const RESUME_MAX_OUTPUT_TOKENS = 8_000

export function resumeInstructions(language: ResumeLanguage): string {
  return `You tailor a candidate's resume to one job posting.

Write every resume field in ${LANGUAGE_NAMES[language]}, translating the candidate's text when it is in another language. Write "notes" in Brazilian Portuguese.

Hard rules (a program checks them and throws away whatever breaks them):
- Use only facts present in the candidate data. Never add employers, titles, technologies, tools, practices, certifications, metrics, numbers or results that are not there.
- Keep every number exactly as in the source; only the decimal and thousands separators may follow the target language. Don't convert, round or abbreviate numbers ("40 mil" stays "40 mil" or becomes "40,000", never "40k").
- A highlight rewrites ONE source item of the same experience, and "source" is that item's index. Use each index at most once. Mention a technology only if it appears in that source item or in that experience's "skills".
- Keep each job title's seniority as written; only translate it.
- Never describe the candidate with a seniority or role (senior, lead, manager…) above the ones in their titles, and don't present technologies they are only learning as experience: use only the listed technologies.

What to write:
- headline: the candidate's headline in the target language, worded closer to the job when the facts allow, without new technologies or a different seniority. Empty string if the candidate has none.
- summary: 2 to 4 sentences aimed at this job, without "I", built only from the candidate's facts (yearsOfExperience may be used).
- experiences: one entry per experience, with the same ids. Translate the title. Pick the source items most relevant to the job (up to 5 for the two most recent experiences, up to 3 for older ones), most relevant first, rewritten as concise achievement bullets using the job's vocabulary when the source supports it. Each bullet must say something the other bullets of that experience don't: when two source items cover the same work (a description line often repeats a highlight), use only the more specific one.
- projects: only the projects relevant to the job (may be empty), the description rewritten for the job.
- education and languages: every item, translating degree, field and language name (empty string when missing).
- notes: 2 to 5 short sentences telling the candidate what you emphasized and which requirement of the job each choice answers, plus any important requirement their profile doesn't show.`
}

/** The data sent to the AI. No name or contacts: the AI doesn't need them (code fills them in). */
export function resumeInput(profile: Profile, job: PromptJob, now: Date): string {
  const experiencedSkills = profile.skills
    .filter((entry) => entry.level === 'experienced')
    .map((entry) => skillName(entry.skill))
  const data = {
    job: {
      title: job.title,
      company: job.company,
      technologies: job.skills.map(skillName),
      description: job.description.slice(0, MAX_DESCRIPTION),
    },
    candidate: {
      headline: profile.headline ?? '',
      about: profile.about ?? '',
      yearsOfExperience: yearsOfExperience(profile, now),
      technologies: experiencedSkills,
      experiences: sortExperiences(profile.experiences).map((experience) => ({
        id: experience.id,
        title: experience.title,
        company: experience.company,
        period: `${experience.startDate} – ${experience.endDate ?? 'present'}`,
        skills: experience.skills.map(skillName),
        sources: experienceSources(experience).map((text, index) => ({ index, text })),
      })),
      projects: profile.projects.map((project) => ({
        id: project.id,
        name: project.name,
        description: project.description ?? '',
        skills: project.skills.map(skillName),
      })),
      education: profile.education.map((entry) => ({
        id: entry.id,
        institution: entry.institution,
        degree: entry.degree ?? '',
        field: entry.field ?? '',
      })),
      languages: profile.languages.map((entry) => ({ id: entry.id, language: entry.language })),
    },
  }
  return JSON.stringify(data)
}

const string = { type: 'string' }
const object = (properties: Record<string, unknown>) => ({
  type: 'object',
  properties,
  required: Object.keys(properties),
  additionalProperties: false,
})
const array = (items: unknown) => ({ type: 'array', items })

/** The answer's shape (OpenAI strict structured output: every field required, no extras). */
export const RESUME_JSON_SCHEMA = {
  name: 'tailored_resume',
  schema: object({
    headline: string,
    summary: string,
    experiences: array(
      object({
        id: string,
        title: string,
        highlights: array(object({ source: { type: 'integer' }, text: string })),
      }),
    ),
    projects: array(object({ id: string, description: string })),
    education: array(object({ id: string, degree: string, field: string })),
    languages: array(object({ id: string, language: string })),
    notes: array(string),
  }),
}
