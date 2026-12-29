import type { Profile, Seniority } from '@rumo/contracts'
import { numberSet, practicedTechnologies, senioritySet } from './facts.js'
import { experienceSources, yearsOfExperience } from './sources.js'

export type ProfileClaims = {
  /** Technologies (slugs) the user may claim in general texts. */
  claimable: Set<string>
  seniority: Set<Seniority>
  numbers: Set<string>
}

/** What the whole profile supports, for texts that aren't about one experience or project. */
export function profileClaims(profile: Profile, now: Date): ProfileClaims {
  // The technologies they have experience with, the ones used in their jobs, and the ones in their
  // projects and texts, except those they marked as "learning" or "want to learn" or only say they
  // study ("Estudando Kafka" is not experience).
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

  return {
    claimable,
    // The seniority the profile shows (its titles, headline and about).
    seniority: senioritySet(
      [profile.headline, ...profile.experiences.map((entry) => entry.title)],
      [profile.about],
    ),
    // Any number from the profile, or the years of experience.
    numbers: numberSet(
      profile.headline,
      profile.about,
      yearsOfExperience(profile, now)?.toString(),
      ...profile.experiences.flatMap((entry) => [entry.title, ...experienceSources(entry)]),
      ...profile.projects.map((entry) => entry.description),
    ),
  }
}
