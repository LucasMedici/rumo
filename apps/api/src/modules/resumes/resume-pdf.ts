import { readFileSync } from 'node:fs'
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
import PDFDocument from 'pdfkit'

// Embedded, so every accent and symbol is there whatever the reader has installed.
const font = (name: string) =>
  readFileSync(new URL(`../../../assets/fonts/${name}`, import.meta.url))
const REGULAR = font('Geist-Regular.ttf')
const BOLD = font('Geist-SemiBold.ttf')

const MARGIN = 50
const INK = '#111111'
const SOFT = '#444444'
const BULLET_INDENT = 12
/** One symbol per letter: joined ones ("fi") are read as a single letter by some systems. */
const LAYOUT = {
  lineGap: 2,
  features: { liga: false, clig: false, dlig: false, calt: false },
} as unknown as PDFKit.Mixins.TextOptions

/** The font has no emoji: they would print as empty boxes. */
const printable = (text: string) =>
  text.replace(/\p{Extended_Pictographic}|\p{Emoji_Modifier}|\u{FE0F}|\u{200D}/gu, (symbol) =>
    '©®™'.includes(symbol) ? symbol : '',
  )

/**
 * The resume as an A4 PDF for applicant tracking systems: one column, real text in reading order,
 * common section titles, no tables, icons or photo.
 */
export function renderResumePdf(
  content: ResumeContent,
  { language, title }: { language: ResumeLanguage; title: string },
): Promise<Buffer> {
  const texts = RESUME_TEXTS[language]
  const doc = new PDFDocument({
    size: 'A4',
    margin: MARGIN,
    lang: language === 'en' ? 'en' : 'pt-BR',
    displayTitle: true,
    info: { Title: title, Author: content.fullName ?? '', Creator: 'Rumo', Producer: 'Rumo' },
  })
  const chunks: Buffer[] = []
  const done = new Promise<Buffer>((resolve, reject) => {
    doc.on('data', (chunk: Buffer) => chunks.push(chunk))
    doc.on('end', () => resolve(Buffer.concat(chunks)))
    doc.on('error', reject)
  })
  doc.registerFont('regular', REGULAR).registerFont('bold', BOLD)

  const width = doc.page.width - MARGIN * 2
  const bottom = doc.page.height - MARGIN

  /** Starts a new page when `height` doesn't fit in this one. */
  const keepTogether = (height: number) => {
    if (doc.y + height > bottom && doc.y > MARGIN) doc.addPage()
  }
  const write = (
    text: string,
    { bold = false, size = 10, color = INK, gap = 0, indent = 0, together = 0 } = {},
  ) => {
    const value = printable(text)
    const options = { width: width - indent, ...LAYOUT }
    doc.font(bold ? 'bold' : 'regular').fontSize(size)
    // Never a line alone at the bottom: the paragraph moves whole, unless it is longer than a page.
    const height = doc.heightOfString(value, options) + together
    if (height < bottom - MARGIN) keepTogether(height)
    doc.fillColor(color).text(value, MARGIN + indent, doc.y, options)
    doc.y += gap
  }
  const bullet = (text: string) => {
    doc.font('regular').fontSize(10)
    const height = doc.heightOfString(printable(text), { width: width - BULLET_INDENT, ...LAYOUT })
    if (height < bottom - MARGIN) keepTogether(height)
    const { y } = doc
    doc.fillColor(INK).text('•', MARGIN, y, { ...LAYOUT, lineBreak: false })
    doc.y = y
    write(text, { indent: BULLET_INDENT, gap: 2 })
  }
  const section = (name: string) => {
    doc.y += 10
    // Room for the title and the first lines under it.
    write(name.toLocaleUpperCase(language === 'en' ? 'en' : 'pt-BR'), {
      bold: true,
      size: 11,
      gap: 1,
      together: 46,
    })
    doc
      .moveTo(MARGIN, doc.y)
      .lineTo(MARGIN + width, doc.y)
      .lineWidth(0.5)
      .strokeColor('#999999')
      .stroke()
    doc.y += 6
  }
  const joined = (...parts: (string | null)[]) => parts.filter(Boolean).join(' | ')

  if (content.fullName) write(content.fullName, { bold: true, size: 20 })
  if (content.headline) write(content.headline, { size: 11.5, gap: 2 })
  // Lines break between contacts, never inside one: a link cut in two is a broken link.
  doc.font('regular').fontSize(9.5)
  const contactLines: string[] = []
  for (const contact of resumeContacts(content)) {
    const last = contactLines.at(-1)
    const joint = last === undefined ? contact : `${last} | ${contact}`
    if (last !== undefined && doc.widthOfString(joint, LAYOUT) <= width) {
      contactLines[contactLines.length - 1] = joint
    } else contactLines.push(contact)
  }
  for (const contactLine of contactLines) write(contactLine, { size: 9.5, color: SOFT })

  if (content.summary) {
    section(texts.summary)
    write(content.summary)
  }

  if (content.experiences.length > 0) {
    section(texts.experience)
    content.experiences.forEach((experience, index) => {
      if (index > 0) doc.y += 7
      // The job's lines stay with its first bullet.
      write(`${experience.title} - ${experience.company}`, { bold: true, size: 10.5, together: 44 })
      const period = formatResumePeriod(experience.startDate, experience.endDate, language, {
        current: true,
      })
      write(joined(period, experiencePlace(experience, language)), {
        size: 9.5,
        color: SOFT,
        gap: 2,
      })
      for (const highlight of experience.highlights) bullet(highlight)
    })
  }

  if (content.skills.length > 0) {
    section(texts.skills)
    write(content.skills.map(skillName).join(', '))
  }

  if (content.projects.length > 0) {
    section(texts.projects)
    content.projects.forEach((project, index) => {
      if (index > 0) doc.y += 5
      write(project.name, { bold: true, size: 10.5, together: 16 })
      if (project.url) write(displayUrl(project.url), { size: 9.5, color: SOFT })
      if (project.description) write(project.description)
    })
  }

  if (content.education.length > 0) {
    section(texts.education)
    content.education.forEach((entry, index) => {
      if (index > 0) doc.y += 5
      const course = [entry.degree, entry.field].filter(Boolean).join(', ')
      write(course || entry.institution, { bold: true, size: 10.5, together: 16 })
      const period = formatResumePeriod(entry.startDate, entry.endDate, language)
      const details = joined(course ? entry.institution : null, period)
      if (details) write(details, { size: 9.5, color: SOFT })
    })
  }

  if (content.certifications.length > 0) {
    section(texts.certifications)
    for (const entry of content.certifications) {
      const issuedAt = entry.issuedAt && formatResumeMonth(entry.issuedAt, language)
      write(joined(entry.name, entry.issuer, issuedAt), { gap: 2 })
    }
  }

  if (content.languages.length > 0) {
    section(texts.languages)
    write(
      content.languages
        .map((entry) => `${entry.language} (${texts.levels[entry.level]})`)
        .join(', '),
    )
  }

  doc.end()
  return done
}
