import { formatPage, type CopyFormat, type CurrentPage } from './pageLink'

export async function copyPage(
  page: CurrentPage,
  format: CopyFormat,
  removeTracking = false,
): Promise<void> {
  await navigator.clipboard.writeText(formatPage(page, format, removeTracking))
}
