import {
  displayUrl,
  experiencePlace,
  formatResumeMonth,
  formatResumePeriod,
  RESUME_TEXTS,
  type ResumeContent,
  type ResumeLanguage,
  resumeContacts,
  skillName,
} from '@rumo/contracts'
import type { ReactNode } from 'react'

/** The items with a key made of their text: edited resumes can repeat a text. */
function withKeys<T>(items: T[], textOf: (item: T) => string): { key: string; item: T }[] {
  const seen = new Map<string, number>()
  return items.map((item) => {
    const text = textOf(item)
    const count = (seen.get(text) ?? 0) + 1
    seen.set(text, count)
    return { key: `${text}#${count}`, item }
  })
}

type Props = { content: ResumeContent; language: ResumeLanguage }

/** The resume as a document, in its own language (the PDF, made by the API, has the same texts). */
export function ResumeDocument({ content, language }: Props) {
  const texts = RESUME_TEXTS[language]
  const contacts = resumeContacts(content)

  return (
    <article
      lang={language === 'en' ? 'en' : 'pt-BR'}
      className="grid gap-6 rounded-xl border bg-card p-6 text-sm leading-relaxed sm:p-10"
    >
      <header className="grid gap-1">
        <h2 className="text-balance font-semibold text-2xl tracking-tight">
          {content.fullName ?? '—'}
        </h2>
        {content.headline ? (
          <p className="text-base text-muted-foreground">{content.headline}</p>
        ) : null}
        {contacts.length > 0 ? (
          <p className="mt-1 text-muted-foreground">{contacts.join(' · ')}</p>
        ) : null}
      </header>

      {content.summary ? (
        <Section title={texts.summary}>
          <p className="text-pretty">{content.summary}</p>
        </Section>
      ) : null}

      {content.experiences.length > 0 ? (
        <Section title={texts.experience}>
          <div className="grid gap-5">
            {withKeys(content.experiences, (entry) => `${entry.company}-${entry.startDate}`).map(
              ({ key, item: experience }) => {
                const place = experiencePlace(experience, language)
                return (
                  <div key={key} className="grid gap-1.5">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                      <h4 className="font-medium">
                        {experience.title}
                        <span className="font-normal text-muted-foreground">
                          {' · '}
                          {experience.company}
                        </span>
                      </h4>
                      <span className="text-muted-foreground text-xs tabular-nums">
                        {formatResumePeriod(experience.startDate, experience.endDate, language, {
                          current: true,
                        })}
                      </span>
                    </div>
                    {place ? <p className="text-muted-foreground text-xs">{place}</p> : null}
                    {experience.highlights.length > 0 ? (
                      <ul className="grid list-disc gap-1 pl-5 marker:text-muted-foreground">
                        {withKeys(experience.highlights, String).map(
                          ({ key: line, item: highlight }) => (
                            <li key={line} className="text-pretty">
                              {highlight}
                            </li>
                          ),
                        )}
                      </ul>
                    ) : null}
                  </div>
                )
              },
            )}
          </div>
        </Section>
      ) : null}

      {content.skills.length > 0 ? (
        <Section title={texts.skills}>
          <p>{content.skills.map(skillName).join(' · ')}</p>
        </Section>
      ) : null}

      {content.projects.length > 0 ? (
        <Section title={texts.projects}>
          <div className="grid gap-3">
            {withKeys(content.projects, (entry) => entry.name).map(({ key, item: project }) => (
              <div key={key} className="grid gap-0.5">
                <h4 className="font-medium">
                  {project.name}
                  {project.url ? (
                    <span className="font-normal text-muted-foreground">
                      {' · '}
                      {displayUrl(project.url)}
                    </span>
                  ) : null}
                </h4>
                {project.description ? <p className="text-pretty">{project.description}</p> : null}
              </div>
            ))}
          </div>
        </Section>
      ) : null}

      {content.education.length > 0 ? (
        <Section title={texts.education}>
          <div className="grid gap-3">
            {withKeys(content.education, (entry) => entry.institution).map(
              ({ key, item: entry }) => {
                const course = [entry.degree, entry.field].filter(Boolean).join(', ')
                const period = formatResumePeriod(entry.startDate, entry.endDate, language)
                return (
                  <div key={key} className="flex flex-wrap items-baseline justify-between gap-x-4">
                    <p>
                      <span className="font-medium">{entry.institution}</span>
                      {course ? <span className="text-muted-foreground"> · {course}</span> : null}
                    </p>
                    {period ? (
                      <span className="text-muted-foreground text-xs tabular-nums">{period}</span>
                    ) : null}
                  </div>
                )
              },
            )}
          </div>
        </Section>
      ) : null}

      {content.certifications.length > 0 ? (
        <Section title={texts.certifications}>
          <ul className="grid gap-1">
            {withKeys(content.certifications, (entry) => entry.name).map(({ key, item: entry }) => (
              <li key={key} className="flex flex-wrap items-baseline justify-between gap-x-4">
                <span>
                  <span className="font-medium">{entry.name}</span>
                  {entry.issuer ? (
                    <span className="text-muted-foreground"> · {entry.issuer}</span>
                  ) : null}
                </span>
                {entry.issuedAt ? (
                  <span className="text-muted-foreground text-xs tabular-nums">
                    {formatResumeMonth(entry.issuedAt, language)}
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
        </Section>
      ) : null}

      {content.languages.length > 0 ? (
        <Section title={texts.languages}>
          <p>
            {content.languages
              .map((entry) => `${entry.language} (${texts.levels[entry.level]})`)
              .join(' · ')}
          </p>
        </Section>
      ) : null}
    </article>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="grid gap-2.5">
      <h3 className="border-b pb-1.5 font-semibold text-muted-foreground text-xs uppercase tracking-wider">
        {title}
      </h3>
      {children}
    </section>
  )
}
