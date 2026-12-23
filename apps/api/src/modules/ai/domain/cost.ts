import type { AiUsage } from '../platforms.js'

/** Model prices in US$ per 1 million tokens; null while the user hasn't typed them. */
export type ModelPrices = { inputPrice: number | null; outputPrice: number | null }

/** What a call cost in US$, or null without both prices. */
export function costOf(usage: AiUsage, prices: ModelPrices): number | null {
  if (prices.inputPrice === null || prices.outputPrice === null) return null
  return (usage.inputTokens * prices.inputPrice + usage.outputTokens * prices.outputPrice) / 1e6
}
