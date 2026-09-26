import type { ParsedPattern } from './types'

/** Pattern paths use WHATWG URL serialization, just like navigation URLs. */
export function parsePattern(input: string): ParsedPattern {
  if (!input || /[\s\\?#*]/u.test(input)) {
    throw new Error('Expected a bare DNS hostname or hostname/path without URL syntax')
  }
  const slash = input.indexOf('/')
  const rawHost = slash === -1 ? input : input.slice(0, slash)
  if (/[:@]/.test(rawHost)) throw new Error('Schemes, ports and credentials are not supported')
  let url: URL
  try {
    url = new URL(`https://${input}`)
  } catch {
    throw new Error('Invalid hostname/path')
  }
  const hostname = url.hostname.replace(/\.$/, '')
  const labels = hostname.split('.')
  if (
    !rawHost ||
    hostname.length > 253 ||
    /^[0-9.]+$/.test(hostname) ||
    labels.some((label) => !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label))
  ) {
    throw new Error('Expected a DNS hostname; IP literals are not supported')
  }
  const pathPrefix = slash === -1 ? '' : url.pathname
  return Object.freeze({
    hostname,
    pathPrefix,
    normalized: hostname + pathPrefix,
    hostnameDepth: labels.length,
  })
}

export function parseNavigation(input: string): URL | 'invalid-url' | 'unsupported-url' {
  try {
    const url = new URL(input)
    return url.protocol === 'http:' || url.protocol === 'https:' ? url : 'unsupported-url'
  } catch {
    return 'invalid-url'
  }
}

export function matchesParsedUrl(url: URL, pattern: ParsedPattern): boolean {
  const hostname = url.hostname.replace(/\.$/, '')
  return (
    (hostname === pattern.hostname || hostname.endsWith(`.${pattern.hostname}`)) &&
    url.pathname.startsWith(pattern.pathPrefix)
  )
}

export function matchesPattern(url: string, pattern: ParsedPattern): boolean {
  const parsed = parseNavigation(url)
  return typeof parsed !== 'string' && matchesParsedUrl(parsed, pattern)
}
