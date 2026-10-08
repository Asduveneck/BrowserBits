// Keep this list conservative: generic parameters such as "id" and "ref"
// may be needed by the destination page.
const trackingParameters = new Set([
  'gclid',
  'dclid',
  'gbraid',
  'wbraid',
  'fbclid',
  'msclkid',
  'ttclid',
  'twclid',
  'yclid',
  'mc_cid',
  'mc_eid',
])

export function removeTrackingParameters(url: string): string {
  const hashIndex = url.indexOf('#')
  const end = hashIndex < 0 ? url.length : hashIndex
  const queryIndex = url.indexOf('?')
  if (queryIndex < 0 || queryIndex > end) return url

  const parameters = url.slice(queryIndex + 1, end).split('&')
  const kept = parameters.filter((parameter) => {
    const rawName = parameter.split('=', 1)[0]
    let name: string
    try {
      name = decodeURIComponent(rawName.replace(/\+/g, ' ')).toLowerCase()
    } catch {
      return true
    }
    return !name.startsWith('utm_') && !trackingParameters.has(name)
  })

  // Avoid URLSearchParams serialization: preserve untouched bytes, ordering,
  // duplicate parameters, and encoding in the remaining URL.
  if (kept.length === parameters.length) return url
  return url.slice(0, queryIndex) + (kept.length ? `?${kept.join('&')}` : '') + url.slice(end)
}
