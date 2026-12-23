import { describe, expect, it } from 'vitest'
import { draftAfterSave, notesChanged, notesText } from './notes-draft'

const A = '0193a0c0-0000-7000-8000-00000000000a'
const B = '0193a0c0-0000-7000-8000-00000000000b'

describe('notesText', () => {
  it('shows the saved notes until the user types', () => {
    expect(notesText(null, A, 'Falei com a Ana')).toBe('Falei com a Ana')
    expect(notesText(null, A, null)).toBe('')
  })

  it('does not carry a draft to another job, even when both have the same saved notes', () => {
    const draft = { jobId: A, text: 'Entrevista dia 10' }
    expect(notesText(draft, A, null)).toBe('Entrevista dia 10')
    expect(notesText(draft, B, null)).toBe('')
    expect(notesChanged(notesText(draft, B, null), null)).toBe(false) // nothing to save on B
  })

  it('keeps an emptied field empty (clearing the notes is a change)', () => {
    const text = notesText({ jobId: A, text: '' }, A, 'Antiga')
    expect(text).toBe('')
    expect(notesChanged(text, 'Antiga')).toBe(true)
  })
})

describe('draftAfterSave', () => {
  it('drops the saved draft, but keeps what was typed while saving', () => {
    expect(draftAfterSave({ jobId: A, text: 'oi ' }, A, 'oi ')).toBeNull()
    const typedMore = { jobId: A, text: 'oi, tudo bem' }
    expect(draftAfterSave(typedMore, A, 'oi')).toBe(typedMore)
  })

  it('leaves the draft of another job alone', () => {
    const onB = { jobId: B, text: 'oi' }
    expect(draftAfterSave(onB, A, 'oi')).toBe(onB)
  })
})
