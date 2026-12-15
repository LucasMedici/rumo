import { describe, expect, it } from 'vitest'
import { curateOpenAiModels, isTextModel } from './openai-models.js'

// Model ids as returned by GET /v1/models (a mix of families, media and snapshots).
const LIST = [
  'gpt-4o',
  'gpt-4o-mini',
  'gpt-4o-2024-08-06',
  'gpt-4o-audio-preview',
  'gpt-4o-realtime-preview',
  'gpt-4o-mini-tts',
  'gpt-4o-transcribe',
  'gpt-4.1',
  'gpt-4.1-mini',
  'gpt-4.1-nano',
  'gpt-4-turbo',
  'gpt-4',
  'gpt-4-0613',
  'gpt-3.5-turbo',
  'gpt-3.5-turbo-instruct',
  'gpt-5',
  'gpt-5-mini',
  'gpt-5-nano',
  'gpt-5-2025-08-07',
  'gpt-5-chat-latest',
  'gpt-5-codex',
  'gpt-image-1',
  'o3',
  'o4-mini',
  'o3-deep-research',
  'text-embedding-3-small',
  'whisper-1',
  'dall-e-3',
  'omni-moderation-latest',
  'davinci-002',
]

describe('isTextModel', () => {
  it('keeps chat models and drops media, tools, snapshots and old generations', () => {
    expect(LIST.filter(isTextModel)).toEqual([
      'gpt-4o',
      'gpt-4o-mini',
      'gpt-4.1',
      'gpt-4.1-mini',
      'gpt-4.1-nano',
      'gpt-5',
      'gpt-5-mini',
      'gpt-5-nano',
      'o3',
      'o4-mini',
    ])
  })
})

describe('curateOpenAiModels', () => {
  it('lists the text models from the newest version down, base model first', () => {
    expect(curateOpenAiModels(LIST).map((model) => model.id)).toEqual([
      'gpt-5',
      'gpt-5-mini',
      'gpt-5-nano',
      'gpt-4.1',
      'gpt-4.1-mini',
      'gpt-4.1-nano',
      'gpt-4o',
      'gpt-4o-mini',
      'o3',
      'o4-mini',
    ])
  })

  it('places tier names ("gpt-6-luna") with their version, never labeling any model', () => {
    const models = curateOpenAiModels(['gpt-5.4-nano', 'gpt-6-luna', 'gpt-6-astra', 'gpt-5.5'])
    expect(models).toEqual([
      { id: 'gpt-6-astra' },
      { id: 'gpt-6-luna' },
      { id: 'gpt-5.5' },
      { id: 'gpt-5.4-nano' },
    ])
  })

  it('handles a key that sees no GPT model', () => {
    expect(curateOpenAiModels(['o3', 'whisper-1'])).toEqual([{ id: 'o3' }])
    expect(curateOpenAiModels([])).toEqual([])
  })
})
