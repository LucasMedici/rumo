import type { ResumeContent } from '@rumo/contracts'
import { describe, expect, it } from 'vitest'
import {
  hasSkill,
  move,
  newItem,
  newLine,
  parseDraft,
  pdfFileName,
  skillFromText,
  toContent,
  toDraft,
  withoutBlankLines,
} from './resume-draft'
import { createResumeDrafts } from './resume-drafts'

const content: ResumeContent = {
  fullName: 'Pessoa Teste',
  headline: null,
  location: null,
  contact: { email: null, phone: null, linkedinUrl: null, githubUrl: null, websiteUrl: null },
  summary: 'Resumo',
  experiences: [
    {
      title: 'Dev',
      company: 'Acme',
      location: null,
      workMode: null,
      startDate: '2022-01',
      endDate: null,
      highlights: ['Um', 'Dois'],
    },
  ],
  skills: ['nodejs'],
  projects: [],
  education: [],
  certifications: [],
  languages: [{ language: 'Inglês', level: 'advanced' }],
}

describe('resume draft', () => {
  it('goes to the form and back without changing', () => {
    expect(toContent(toDraft(content))).toEqual(content)
    expect(parseDraft(toDraft(content)).input).toEqual({ content })
  })

  it('leaves out blank topics', () => {
    const draft = toDraft(content)
    draft.experiences[0]?.highlights.splice(1, 0, newLine('  '))
    expect(toContent(withoutBlankLines(draft)).experiences[0]?.highlights).toEqual(['Um', 'Dois'])
  })

  it('points each error at its field, in Portuguese', () => {
    const draft = toDraft({ ...content, fullName: null })
    draft.experiences.push(newItem.experiences())
    draft.contact = { ...draft.contact, websiteUrl: 'javascript:alert(1)', email: 'x' }
    draft.projects.push({ ...newItem.projects(), name: 'a'.repeat(201) })
    const [job] = draft.experiences
    if (job) job.endDate = '2020-01'
    const { errors } = parseDraft(draft)
    expect(errors).toMatchObject({
      fullName: ['Informe o nome.'],
      'experiences.0.endDate': ['O fim precisa ser depois do início.'],
      'experiences.1.title': ['Informe o cargo.'],
      'experiences.1.company': ['Informe a empresa.'],
      'experiences.1.startDate': ['Informe o mês e o ano.'],
      'contact.websiteUrl': ['Informe um link válido, começando com http:// ou https://.'],
      'contact.email': ['Informe um e-mail válido.'],
      'projects.0.name': ['Texto muito longo: o máximo é 200 caracteres.'],
    })
  })

  it('moves an item one place and stops at the ends', () => {
    expect(move(['a', 'b', 'c'], 1, -1)).toEqual(['b', 'a', 'c'])
    expect(move(['a', 'b'], 1, 1)).toEqual(['a', 'b'])
    expect(move(['a', 'b'], 0, -1)).toEqual(['a', 'b'])
  })

  it('recognizes typed skills', () => {
    expect(skillFromText(' node.js ')).toBe('nodejs')
    expect(skillFromText('Comunicação')).toBe('Comunicação')
    expect(hasSkill(['nodejs'], 'Node.js')).toBe(true)
  })
})

describe('resume drafts', () => {
  it('only asks before leaving when something changed', () => {
    const drafts = createResumeDrafts()
    drafts.start('a', content)
    expect(drafts.hasUnsaved()).toBe(false)
    drafts.update('a', (draft) => ({ ...draft, summary: 'Outro' }))
    expect(drafts.changed('a')).toBe(true)
    drafts.update('a', (draft) => ({ ...draft, summary: 'Resumo' }))
    expect(drafts.hasUnsaved()).toBe(false)
    drafts.finish('a')
    expect(drafts.get('a')).toBeUndefined()
  })
})

describe('pdfFileName', () => {
  it('says who, which job and where, without invalid characters', () => {
    expect(pdfFileName({ content, jobTitle: 'Dev C/C++: Pleno', companyName: 'Acme "BR"' })).toBe(
      'Pessoa Teste - Dev C C++ Pleno - Acme BR.pdf',
    )
  })
})
