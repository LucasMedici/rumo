import type { AiModel } from '@rumo/contracts'

// OpenAI's model list (GET /v1/models) mixes text models with audio, image, embedding and old
// snapshots, and new families keep arriving. The rules below keep the text models, newest first.
// They don't label any model as cheaper or better: prices are not in the API and names don't tell
// them (it went from "gpt-5-nano" to tiers like "gpt-6-luna").

/** Not for writing resumes: other media, special tools, previews and dated snapshots. */
const EXCLUDED =
  /audio|realtime|tts|transcribe|image|search|embedding|moderation|instruct|codex|research|computer-use|preview|chat-latest|-\d{4}-\d{2}-\d{2}$|-\d{4}$/

/** Older generations: worse and often pricier than the current small models. */
const OLD = /^gpt-3\.5|^gpt-4(?:-|$)/

export function isTextModel(id: string): boolean {
  return (/^gpt-\d/.test(id) || /^o\d/.test(id)) && !EXCLUDED.test(id) && !OLD.test(id)
}

/** "gpt-6-luna" → { version: 6, suffix: 'luna' }; "gpt-4o-mini" → { version: 4, suffix: 'mini' }. */
function parseGpt(id: string) {
  const match = /^gpt-(\d+(?:\.\d+)?)o?(?:-(.+))?$/.exec(id)
  return match ? { version: Number(match[1]), suffix: match[2] ?? '' } : null
}

/**
 * The text models of the list: GPT models from the newest version down (the base model of each
 * version first, then its variants by name), then reasoning models (o-series).
 */
export function curateOpenAiModels(ids: readonly string[]): AiModel[] {
  const rank = (id: string): [number, number, string, string] => {
    const parsed = parseGpt(id)
    if (parsed) return [0, -parsed.version, parsed.suffix, id]
    return [1, 0, '', id]
  }
  return [...new Set(ids)]
    .filter(isTextModel)
    .sort((a, b) => {
      const [x, y] = [rank(a), rank(b)]
      return x[0] - y[0] || x[1] - y[1] || x[2].localeCompare(y[2]) || x[3].localeCompare(y[3])
    })
    .map((id) => ({ id }))
}
