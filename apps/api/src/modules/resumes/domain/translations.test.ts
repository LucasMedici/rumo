import { describe, expect, it } from 'vitest'
import { translateDegree, translateField, translateSpokenLanguage } from './translations.js'

describe('translateDegree', () => {
  it('keeps the level of the degree in both directions', () => {
    expect(translateDegree('Bacharelado', 'en').text).toBe("Bachelor's degree")
    expect(translateDegree('Mestrado', 'en').text).toBe("Master's degree")
    expect(translateDegree('Tecnólogo', 'en').text).toBe('Technologist degree')
    expect(translateDegree('Bachelor’s degree', 'pt').text).toBe('Bacharelado')
    expect(translateDegree('BSc', 'pt').text).toBe('Bacharelado')
  })

  it('ignores case and accents, and keeps the wording already in the language', () => {
    expect(translateDegree('pos-graduacao', 'en').text).toBe('Postgraduate program')
    expect(translateDegree('Bacharel', 'pt').text).toBe('Bacharel')
    expect(translateDegree('BSc', 'en').text).toBe('BSc')
  })

  it('translates a degree written with its field', () => {
    expect(translateDegree('Bacharelado em Ciência da Computação', 'en').text).toBe(
      "Bachelor's degree in Computer Science",
    )
    expect(translateDegree('Bachelor of Science in Computer Science', 'pt').text).toBe(
      'Bacharelado em Ciência da Computação',
    )
  })

  it('leaves what it does not know as written, never half translated', () => {
    for (const text of ['Bacharelado incompleto', 'Bacharelado em Oceanografia', 'Nanodegree']) {
      expect(translateDegree(text, 'en')).toEqual({ text, known: false })
    }
  })
})

describe('translateField and translateSpokenLanguage', () => {
  it('translates known terms and keeps the others', () => {
    expect(translateField('Engenharia de Computação', 'en').text).toBe('Computer Engineering')
    expect(translateField('Data Science', 'pt').text).toBe('Ciência de Dados')
    expect(translateField('Oceanografia', 'en')).toEqual({ text: 'Oceanografia', known: false })
    expect(translateSpokenLanguage('inglês', 'en').text).toBe('English')
    expect(translateSpokenLanguage('German', 'pt').text).toBe('Alemão')
    expect(translateSpokenLanguage('Guarani', 'en')).toEqual({ text: 'Guarani', known: false })
  })
})
