import { removeTrackingParameters } from './tracking'

export type CurrentPage = {
  title: string
  url: string
}

export type CopyFormat = 'url' | 'markdown' | 'title-url'

// The exact text a copy action writes for a page in the given format.
export function formatPage(page: CurrentPage, format: CopyFormat, removeTracking = false): string {
  const link = removeTracking ? { ...page, url: removeTrackingParameters(page.url) } : page
  if (format === 'markdown') return formatMarkdownLink(link)
  if (format === 'title-url') return `${pageTitle(link)}\n${link.url}`
  return link.url
}

export function pageTitle(page: CurrentPage): string {
  return page.title.trim().replace(/\s+/g, ' ') || new URL(page.url).hostname
}

export function formatMarkdownLink(page: CurrentPage): string {
  // Titles are page-controlled. Escape "\" so a trailing backslash cannot escape
  // the closing bracket, brackets so they cannot nest links or images, and angle
  // brackets so raw HTML cannot reach a Markdown renderer that allows it.
  const title = pageTitle(page).replace(/[\\[\]<>]/g, '\\$&')
  return `[${title}](${markdownDestination(page.url)})`
}

// Keep the URL byte-exact when CommonMark can parse it as a plain destination.
// Unbalanced parentheses or spaces would end the link early, so use the
// angle-bracket form, which cannot contain raw "<" or ">".
function markdownDestination(url: string): string {
  if (!/\s/.test(url) && parenthesesBalance(url)) return url
  return `<${url.replace(/</g, '%3C').replace(/>/g, '%3E')}>`
}

function parenthesesBalance(url: string): boolean {
  let depth = 0
  for (const char of url) {
    if (char === '(') depth++
    else if (char === ')' && --depth < 0) return false
  }
  return depth === 0
}
