/**
 * What the screen shows of a saved key, enough to recognize it and nothing that helps to use it:
 * the platform's prefix and the last 4 characters ("sk-proj-…a1b2", "sk-…a1b2").
 */
export function keyHint(apiKey: string): string {
  const key = apiKey.trim()
  // Only known prefixes: a generic "letters-" rule would show part of keys like "sk-Ab12cd-…".
  const prefix = /^sk-(?:proj-|ant-|or-|svcacct-|admin-)?/.exec(key)?.[0] ?? key.slice(0, 3)
  return `${prefix}…${key.slice(-4)}`
}
