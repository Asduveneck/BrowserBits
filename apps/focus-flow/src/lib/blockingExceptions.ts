import { parsePattern } from '@browserbits/blocker-core'

/** An exception is a hostname, or a path itself and its slash-delimited children. */
export interface ExceptionRegion {
  hostname: string
  path: string
  exact: boolean
}

export function normalizeException(input: string): string {
  const pattern = parsePattern(input.trim())
  if (!pattern.pathPrefix || pattern.pathPrefix === '/') return pattern.hostname
  if (pattern.pathPrefix.endsWith('/')) return pattern.normalized
  return `${pattern.normalized}/`
}

export function exceptionRegions(input: string): ExceptionRegion[] {
  const { hostname, pathPrefix } = parsePattern(input)
  if (!pathPrefix || pathPrefix === '/') return [{ hostname, path: '', exact: false }]
  const path = pathPrefix.endsWith('/') ? pathPrefix.slice(0, -1) : pathPrefix
  return [
    { hostname, path, exact: true },
    { hostname, path: `${path}/`, exact: false },
  ]
}

export function matchesException(url: string, exception: string): boolean {
  let parsed: URL
  try {
    parsed = new URL(url)
  } catch {
    return false
  }
  if (!['http:', 'https:'].includes(parsed.protocol)) return false
  const hostname = parsed.hostname.replace(/\.$/, '')
  return exceptionRegions(exception).some(
    (region) =>
      (hostname === region.hostname || hostname.endsWith(`.${region.hostname}`)) &&
      (region.exact ? parsed.pathname === region.path : parsed.pathname.startsWith(region.path)),
  )
}

/** Intersect hostname/subdomain and path regions without unsupported RE2 lookaheads. */
export function intersectRegions(a: ExceptionRegion, b: ExceptionRegion): ExceptionRegion | null {
  const hostname =
    a.hostname === b.hostname || a.hostname.endsWith(`.${b.hostname}`)
      ? a.hostname
      : b.hostname.endsWith(`.${a.hostname}`)
        ? b.hostname
        : null
  if (!hostname) return null
  if (a.exact) {
    return (b.exact ? a.path === b.path : a.path.startsWith(b.path)) ? { ...a, hostname } : null
  }
  if (b.exact) return b.path.startsWith(a.path) ? { ...b, hostname } : null
  if (a.path.startsWith(b.path)) return { ...a, hostname }
  if (b.path.startsWith(a.path)) return { ...b, hostname }
  return null
}

export function regionRegex(region: ExceptionRegion): string {
  const escape = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const host = escape(region.hostname)
  const path = escape(region.path || '/')
  return `^https?://(?:[^/?#@]*@)?(?:[^/?#:@]+\\.)?${host}\\.?(?::[0-9]+)?${path}${region.exact ? '(?:[?#].*)?$' : '.*$'}`
}
