import type { CurrentPage } from './pageLink'

export async function getCurrentPage(): Promise<CurrentPage> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
  if (!tab?.url) throw new Error('This tab has no available page URL.')
  let url: URL
  try {
    url = new URL(tab.url)
  } catch {
    throw new Error('This tab has no usable page URL.')
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new Error(
      'Copy actions are available on HTTP and HTTPS pages. Open a web page to use Toolbox.',
    )
  }
  return { title: tab.title ?? '', url: tab.url }
}
