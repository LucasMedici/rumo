import type { AiProvider } from '@rumo/contracts'

export const PROVIDER_LABELS: Record<AiProvider, string> = { openai: 'OpenAI' }

/** Official prices (the API doesn't return them, so Rumo doesn't label models by price). */
export const PRICING_PAGES: Record<AiProvider, string> = {
  openai: 'https://openai.com/api/pricing',
}

/** Platforms recognizable by the key's prefix, supported or not. */
export type KeyPlatform = 'openai' | 'openai_or_deepseek' | 'anthropic' | 'openrouter' | 'google'

/**
 * Who issued the key, by its prefix. "sk-" alone is used by both OpenAI (older keys) and
 * DeepSeek, so it stays ambiguous; the platform's answer settles it.
 */
export function detectKeyPlatform(key: string): KeyPlatform | null {
  const value = key.trim()
  if (/^sk-ant-/.test(value)) return 'anthropic'
  if (/^sk-or-/.test(value)) return 'openrouter'
  if (/^sk-(proj|svcacct|admin)-/.test(value)) return 'openai'
  if (/^AIza/.test(value)) return 'google'
  if (/^sk-/.test(value)) return 'openai_or_deepseek'
  return null
}

const OTHER_PLATFORMS: Partial<Record<KeyPlatform, string>> = {
  anthropic: 'da Anthropic',
  openrouter: 'do OpenRouter',
  google: 'do Google',
}

/** What to say under the key field while typing (null = nothing to say yet). */
export function keyHintMessage(key: string): { text: string; supported: boolean } | null {
  const platform = detectKeyPlatform(key)
  if (!platform) return null
  if (platform === 'openai') return { text: 'Chave da OpenAI.', supported: true }
  if (platform === 'openai_or_deepseek') {
    return { text: 'Parece uma chave da OpenAI (ou da DeepSeek).', supported: true }
  }
  return {
    text: `Parece uma chave ${OTHER_PLATFORMS[platform]}. Por enquanto o Rumo conecta só com a OpenAI.`,
    supported: false,
  }
}

/** pt-BR message for an error of the AI routes. */
export function aiErrorMessage(error: unknown): string {
  // ApiError carries the API's error code (read by shape: importing it would load the env).
  const code =
    typeof error === 'object' && error !== null && 'code' in error ? String(error.code) : null
  switch (code) {
    case 'AI_KEY_REJECTED':
      return 'A OpenAI recusou a chave. Confira se ela foi copiada inteira e se ainda está ativa.'
    case 'AI_PROVIDER_UNAVAILABLE':
      return 'A OpenAI não respondeu agora. Tente de novo em alguns minutos.'
    case 'AI_NOT_CONFIGURED':
      return 'O servidor do Rumo ainda não está configurado para guardar chaves de IA.'
    case 'AI_MODEL_UNAVAILABLE':
      return 'Esse modelo não está disponível para a sua chave.'
    case 'AI_NOT_CONNECTED':
      return 'Conecte uma chave de IA nas Configurações para gerar currículos.'
    case 'AI_MODEL_NOT_SELECTED':
      return 'Escolha o modelo da IA nas Configurações para gerar currículos.'
    case 'AI_QUOTA_EXCEEDED':
      return 'A sua conta da OpenAI está sem créditos. Adicione créditos lá e tente de novo.'
    case 'AI_INVALID_OUTPUT':
      return 'A IA devolveu uma resposta incompleta. Tente de novo (ou escolha outro modelo).'
    case 'RATE_LIMITED':
      return 'Muitas tentativas seguidas. Espere um minuto e tente de novo.'
    case 'VALIDATION_ERROR':
      return 'Essa chave não parece válida: confira se não ficou espaço ou parte faltando.'
    default:
      return 'Não foi possível falar com o Rumo agora. Tente novamente.'
  }
}

/**
 * A price typed by the user ("0,10", "0.1", "US$ 0,10"): the number, null when empty, or
 * undefined when it isn't a valid price.
 */
export function parsePrice(text: string): number | null | undefined {
  const value = text
    .replace(/US\$|\$/g, '')
    .trim()
    .replace(',', '.')
  if (value === '') return null
  if (!/^\d+(\.\d+)?$/.test(value)) return undefined
  const price = Number(value)
  return price <= 1_000 ? price : undefined
}

/** A price in the field: "0,1" for 0.1 (pt-BR decimal comma). */
export function formatPriceInput(price: number | null): string {
  return price === null ? '' : String(price).replace('.', ',')
}
