import {
  formatResumePeriod,
  type Profile,
  type ResumeContent,
  type ResumeLanguage,
  type ResumeWarning,
} from '@rumo/contracts'
import { profileClaims } from './claims.js'
import {
  findInvention,
  numberSet,
  seniorityChange,
  seniorityInvention,
  technologySet,
  type Violation,
} from './facts.js'

type Section = ResumeWarning['section']
type Period = { startDate: string | null; endDate: string | null }

const MAX_WARNINGS = 30
const same = (text: string) => text.trim().toLocaleLowerCase('pt-BR')
const periodKey = ({ startDate, endDate }: Period) => `${startDate}/${endDate}`

/**
 * What the user wrote that the profile doesn't have. Only text that differs from what was generated
 * (which was checked then), against the whole profile: people move things around on purpose, so
 * this only asks for a second look and never blocks.
 */
export function checkEditedResume(
  profile: Profile,
  content: ResumeContent,
  original: ResumeContent,
  { language, now }: { language: ResumeLanguage; now: Date },
): ResumeWarning[] {
  const claims = profileClaims(profile, now)
  const technologies = new Set([
    ...claims.claimable,
    ...technologySet(
      ...profile.experiences.map((entry) => entry.title),
      ...profile.experiences.flatMap((entry) => [entry.description, ...entry.highlights]),
      ...profile.projects.flatMap((entry) => [entry.name, entry.description]),
    ),
  ])
  const warnings: ResumeWarning[] = []
  const warn = (section: Section, text: string, violation: Violation | null) => {
    if (violation) warnings.push({ section, text, ...violation })
  }
  /** Numbers and technologies of a text the user changed. */
  const invention = (text: string, numbers: Set<string> = claims.numbers) =>
    findInvention(text, { numbers, technologies })
  /** A company, school, certificate or period that is neither in the profile nor was generated. */
  const fact = (section: Section, text: string, term: string, known: boolean) => {
    if (!known) warnings.push({ section, text, reason: 'fact', term })
  }

  if (content.headline && content.headline !== original.headline) {
    warn(
      'headline',
      content.headline,
      seniorityInvention(content.headline, claims.seniority) ?? invention(content.headline),
    )
  }

  if (content.summary && content.summary !== original.summary) {
    const before = new Set(original.summary?.split(/(?<=[.!?])\s+/))
    for (const sentence of content.summary.split(/(?<=[.!?])\s+/)) {
      if (before.has(sentence)) continue
      warn(
        'summary',
        sentence,
        seniorityInvention(sentence, claims.seniority) ?? invention(sentence),
      )
    }
  }

  const companies = new Set(
    [...profile.experiences, ...original.experiences].map((entry) => same(entry.company)),
  )
  const jobPeriods = new Set([...profile.experiences, ...original.experiences].map(periodKey))
  const generatedBullets = new Set(original.experiences.flatMap((entry) => entry.highlights))
  for (const experience of content.experiences) {
    const where = `${experience.title} · ${experience.company}`
    fact('experience', where, experience.company, companies.has(same(experience.company)))
    fact(
      'experience',
      where,
      formatResumePeriod(experience.startDate, experience.endDate, language, { current: true }) ??
        '',
      jobPeriods.has(periodKey(experience)),
    )
    const generated = original.experiences.find(
      (entry) => entry.company === experience.company && entry.startDate === experience.startDate,
    )
    if (generated?.title !== experience.title) {
      warn(
        'experience',
        experience.title,
        (generated
          ? seniorityChange(generated.title, experience.title)
          : seniorityInvention(experience.title, claims.seniority)) ?? invention(experience.title),
      )
    }
    for (const bullet of experience.highlights) {
      if (generatedBullets.has(bullet)) continue
      warn('experience', bullet, seniorityInvention(bullet, claims.seniority) ?? invention(bullet))
    }
  }

  for (const skill of content.skills) {
    if (original.skills.includes(skill) || claims.claimable.has(skill)) continue
    // A catalog slug is a technology by itself; free text may mention one.
    warn('skills', skill, findInvention(skill, { numbers: numberSet(skill), technologies }))
  }

  const generatedProjects = new Set(original.projects.map((entry) => entry.description))
  for (const { description } of content.projects) {
    if (!description || generatedProjects.has(description)) continue
    warn(
      'project',
      description,
      seniorityInvention(description, claims.seniority) ?? invention(description),
    )
  }

  const schools = new Set(
    [...profile.education, ...original.education].map((entry) => same(entry.institution)),
  )
  const schoolPeriods = new Set([...profile.education, ...original.education].map(periodKey))
  for (const entry of content.education) {
    fact('education', entry.institution, entry.institution, schools.has(same(entry.institution)))
    fact(
      'education',
      entry.institution,
      formatResumePeriod(entry.startDate, entry.endDate, language) ?? '',
      (!entry.startDate && !entry.endDate) || schoolPeriods.has(periodKey(entry)),
    )
  }

  const certificates = new Set(
    [...profile.certifications, ...original.certifications].map((entry) => same(entry.name)),
  )
  for (const { name } of content.certifications) {
    fact('certification', name, name, certificates.has(same(name)))
  }

  return warnings.slice(0, MAX_WARNINGS)
}
