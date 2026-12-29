import { describe, expect, it, vi } from 'vitest'
import { createNotesDrafts, notesChanged } from './notes-draft'

const A = '0193a0c0-0000-7000-8000-00000000000a'
const B = '0193a0c0-0000-7000-8000-00000000000b'

describe('notesChanged', () => {
  it('ignores spaces around the text, and sees cleared notes as a change', () => {
    expect(notesChanged(' oi ', 'oi')).toBe(false)
    expect(notesChanged('', null)).toBe(false)
    expect(notesChanged('', 'Antiga')).toBe(true)
  })
})

describe('createNotesDrafts', () => {
  it('keeps the draft of each job apart', () => {
    const drafts = createNotesDrafts()
    drafts.set(A, 'Entrevista dia 10', null)
    expect(drafts.get(B)).toBeUndefined()
    drafts.set(B, 'Salário a combinar', null)
    expect(drafts.get(A)).toBe('Entrevista dia 10')
  })

  it('keeps an emptied field empty', () => {
    const drafts = createNotesDrafts()
    drafts.set(A, '', 'Antiga')
    expect(drafts.get(A)).toBe('')
    expect(drafts.hasUnsaved()).toBe(true)
  })

  it('has nothing unsaved when the text is back to what was saved', () => {
    const drafts = createNotesDrafts()
    drafts.set(A, 'Antiga e mais', 'Antiga')
    drafts.set(A, 'Antiga ', 'Antiga')
    expect(drafts.get(A)).toBe('Antiga ') // the space being typed is not swallowed
    expect(drafts.hasUnsaved()).toBe(false)
  })

  it('drops the saved draft, but keeps what was typed while saving', () => {
    const drafts = createNotesDrafts()
    drafts.set(A, 'oi ', null)
    drafts.saved(A, 'oi')
    expect(drafts.get(A)).toBeUndefined()

    drafts.set(A, 'oi, tudo bem', null)
    drafts.saved(A, 'oi')
    expect(drafts.get(A)).toBe('oi, tudo bem')
    expect(drafts.hasUnsaved()).toBe(true)
  })

  it('leaves the other jobs alone when one is saved or discarded', () => {
    const drafts = createNotesDrafts()
    drafts.set(A, 'oi', null)
    drafts.set(B, 'oi', null)
    drafts.saved(A, 'oi')
    drafts.discard(A)
    expect(drafts.get(B)).toBe('oi')
  })

  it('tells who is listening, until they stop', () => {
    const drafts = createNotesDrafts()
    const listener = vi.fn()
    const stop = drafts.subscribe(listener)
    drafts.set(A, 'oi', null)
    stop()
    drafts.discard(A)
    expect(listener).toHaveBeenCalledTimes(1)
  })
})
