import { formatMarkdownLink, type CurrentPage } from './pageLink'

import { removeTrackingParameters } from './tracking'

export type CopyFormat = 'url' | 'markdown'

export async function copyPage(
  page: CurrentPage,
  format: CopyFormat,
  removeTracking = false,
): Promise<void> {
  const link = removeTracking ? { ...page, url: removeTrackingParameters(page.url) } : page
  await navigator.clipboard.writeText(format === 'url' ? link.url : formatMarkdownLink(link))
}
