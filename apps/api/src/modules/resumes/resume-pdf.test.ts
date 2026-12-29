import type { ResumeContent } from '@rumo/contracts'
import { getDocument, OPS } from 'pdfjs-dist/legacy/build/pdf.mjs'
import { describe, expect, it } from 'vitest'
import { renderResumePdf } from './resume-pdf.js'

const content: ResumeContent = {
  fullName: 'João Conceição Müller',
  headline: 'Desenvolvedor Back-end',
  location: 'São Paulo, SP',
  contact: {
    email: 'joao@example.com',
    phone: '+55 11 90000-0000',
    linkedinUrl: 'https://www.linkedin.com/in/joao-exemplo/',
    githubUrl: null,
    websiteUrl: null,
  },
  summary: 'Experiência com integração de sistemas, eficiência e configuração de serviços.',
  experiences: [
    {
      title: 'Desenvolvedor Pleno',
      company: 'Ação Tecnologia',
      location: null,
      workMode: 'remote',
      startDate: '2022-03',
      endDate: null,
      highlights: [
        'Reduzi a latência em 30% → menos filas 🚀',
        'Criei APIs “rápidas” – em Node.js',
      ],
    },
  ],
  skills: ['nodejs', 'Scrum'],
  projects: [
    { name: 'Fila', description: 'Biblioteca de filas.', url: 'https://example.com/fila' },
  ],
  education: [
    {
      institution: 'Universidade Federal',
      degree: 'Bacharelado',
      field: 'Ciência da Computação',
      startDate: '2015-02',
      endDate: '2019-12',
    },
  ],
  certifications: [{ name: 'AWS', issuer: 'Amazon', issuedAt: '2024-05', url: null }],
  languages: [{ language: 'Inglês', level: 'advanced' }],
}

/** What a tracking system reads: the text of each page, in the order of the file. */
async function readPages(pdf: Buffer) {
  const document = await getDocument({ data: new Uint8Array(pdf), verbosity: 0 }).promise
  const pages: string[] = []
  for (let number = 1; number <= document.numPages; number++) {
    const page = await document.getPage(number)
    const { items } = await page.getTextContent()
    const text = items.map((item) => ('str' in item ? item.str + (item.hasEOL ? '\n' : '') : ''))
    pages.push(text.join('').replace(/\s+/g, ' ').trim())
  }
  const { info } = (await document.getMetadata()) as { info: Record<string, unknown> }
  return { pages, title: info.Title }
}

describe('renderResumePdf', () => {
  it('is read back whole, with accents, in the order of the resume', async () => {
    const pdf = await renderResumePdf(content, { language: 'pt', title: 'João - Vaga' })
    const { pages, title } = await readPages(pdf)
    expect(title).toBe('João - Vaga')
    expect(pages).toEqual([
      [
        'João Conceição Müller',
        'Desenvolvedor Back-end',
        'São Paulo, SP | joao@example.com | +55 11 90000-0000 | linkedin.com/in/joao-exemplo',
        'RESUMO',
        'Experiência com integração de sistemas, eficiência e configuração de serviços.',
        'EXPERIÊNCIA',
        'Desenvolvedor Pleno - Ação Tecnologia',
        'mar. de 2022 – o momento | Remoto',
        '• Reduzi a latência em 30% → menos filas',
        '• Criei APIs “rápidas” – em Node.js',
        'COMPETÊNCIAS',
        'Node.js, Scrum',
        'PROJETOS',
        'Fila',
        'example.com/fila',
        'Biblioteca de filas.',
        'FORMAÇÃO',
        'Bacharelado, Ciência da Computação',
        'Universidade Federal | fev. de 2015 – dez. de 2019',
        'CERTIFICAÇÕES',
        'AWS | Amazon | mai. de 2024',
        'IDIOMAS',
        'Inglês (Avançado)',
      ].join(' '),
    ])
  })

  it('writes each letter by itself, so "fi" is never read as one symbol', async () => {
    const pdf = await renderResumePdf(
      { ...content, summary: 'Certified in five offices: efficient workflow, first flight.' },
      { language: 'en', title: 'x' },
    )
    const document = await getDocument({ data: new Uint8Array(pdf), verbosity: 0 }).promise
    const { fnArray, argsArray } = await (await document.getPage(1)).getOperatorList()
    const glyphs = fnArray.flatMap((operation, index) =>
      operation === OPS.showText ? (argsArray[index][0] as unknown[]) : [],
    )
    const letters = glyphs.flatMap((glyph) =>
      typeof glyph === 'object' && glyph !== null && 'unicode' in glyph
        ? [String(glyph.unicode)]
        : [],
    )
    expect(letters.join('')).toContain('Certified in five offices: efficient workflow')
    expect(letters.filter((letter) => [...letter].length > 1)).toEqual([])
  })

  it('never cuts a contact in two', async () => {
    const contact = {
      ...content.contact,
      githubUrl: 'https://github.com/joao-conceicao-exemplo',
      websiteUrl: 'https://joao-conceicao-exemplo.example.com/portfolio-de-projetos',
    }
    const pdf = await renderResumePdf({ ...content, contact }, { language: 'pt', title: 'x' })
    const document = await getDocument({ data: new Uint8Array(pdf), verbosity: 0 }).promise
    const { items } = await (await document.getPage(1)).getTextContent()
    const lines = items
      .map((item) => ('str' in item ? item.str + (item.hasEOL ? '\n' : '') : ''))
      .join('')
      .split('\n')
    for (const link of [contact.githubUrl, contact.websiteUrl]) {
      expect(lines.some((line) => line.includes(link.replace('https://', '')))).toBe(true)
    }
  })

  it('goes on to other pages without losing or cutting an item', async () => {
    const [job] = content.experiences
    if (!job) throw new Error('missing experience')
    const highlights = Array.from(
      { length: 20 },
      (_, index) => `Item ${index + 1}: ${'texto de teste '.repeat(12)}fim${index + 1}`,
    )
    const long = { ...content, experiences: [job, job, job].map((e) => ({ ...e, highlights })) }
    const { pages } = await readPages(await renderResumePdf(long, { language: 'en', title: 'x' }))
    expect(pages.length).toBeGreaterThan(1)
    expect(pages.join(' ').match(/• Item \d+: /g)).toHaveLength(60)
    for (const page of pages) {
      // Every item starts and ends on the same page.
      expect(page.match(/Item \d+:/g)?.length ?? 0).toBe(page.match(/fim\d+/g)?.length ?? 0)
      expect(page.endsWith('EXPERIENCE')).toBe(false)
    }
  })

  it('leaves the empty parts out', async () => {
    const empty: ResumeContent = {
      ...content,
      headline: null,
      location: null,
      contact: { email: null, phone: null, linkedinUrl: null, githubUrl: null, websiteUrl: null },
      summary: null,
      experiences: [],
      skills: [],
      projects: [],
      education: [],
      certifications: [],
      languages: [],
    }
    const { pages } = await readPages(await renderResumePdf(empty, { language: 'pt', title: 'x' }))
    expect(pages).toEqual(['João Conceição Müller'])
  })
})
