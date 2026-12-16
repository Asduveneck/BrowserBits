import { removeTrackingParameters } from './tracking'

export const MAX_URL_ITEMS = 5000

export type InvalidUrl = { token: string; reason: string }

export type UrlList = {
  urls: string[]
  duplicates: number
  invalid: InvalidUrl[]
  skipped: number
}

// Markdown link: [label](url) or [label](<url>). The label may contain spaces.
const markdownLink = /\[[^\]]*\]\(\s*<?([^\s)>]*)>?\s*\)/g

function splitTokens(input: string): string[] {
  const text = input.replace(markdownLink, ' $1 ')
  const tokens: string[] = []
  for (const raw of text.split(/\s+/)) {
    if (!raw) continue
    const token = raw.startsWith('<') && raw.endsWith('>') ? raw.slice(1, -1) : raw
    if (token) tokens.push(token)
  }
  return tokens
}

function invalidReason(token: string): string {
  const hasScheme = /^[a-z][a-z0-9+.-]*:/i.test(token)
  const hostWithPort = /^[^/:?#]+\.[^/:?#]+:\d+/.test(token)
  if (!hasScheme || hostWithPort) return 'add https://'
  return 'only http: and https: URLs are supported'
}

// Extracts, validates, and deduplicates URLs from pasted text. The key is the
// WHATWG-normalized href, so fragments and queries distinguish URLs; the first
// occurrence wins and input order is kept.
export function parseUrlList(input: string, options: { removeTracking?: boolean } = {}): UrlList {
  const tokens = splitTokens(input)
  const urls: string[] = []
  const invalid: InvalidUrl[] = []
  const seen = new Set<string>()
  let duplicates = 0

  for (const token of tokens.slice(0, MAX_URL_ITEMS)) {
    let href: string | undefined
    try {
      const url = new URL(token)
      if (url.protocol === 'http:' || url.protocol === 'https:') href = url.href
    } catch {
      // handled below
    }
    if (href === undefined) {
      invalid.push({ token, reason: invalidReason(token) })
      continue
    }
    if (options.removeTracking) href = removeTrackingParameters(href)
    if (seen.has(href)) {
      duplicates++
      continue
    }
    seen.add(href)
    urls.push(href)
  }

  return { urls, duplicates, invalid, skipped: Math.max(0, tokens.length - MAX_URL_ITEMS) }
}

export function formatUrlList(urls: string[], format: 'lines' | 'markdown'): string {
  return urls.map((url) => (format === 'markdown' ? `- <${url}>` : url)).join('\n')
}
