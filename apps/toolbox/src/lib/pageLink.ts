export type CurrentPage = {
  title: string
  url: string
}

export function pageTitle(page: CurrentPage): string {
  return page.title.trim().replace(/\s+/g, ' ') || new URL(page.url).hostname
}

export function formatMarkdownLink(page: CurrentPage): string {
  const title = pageTitle(page).replace(/[[\]]/g, '\\$&')
  return `[${title}](${page.url})`
}
