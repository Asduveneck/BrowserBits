// Opens the URLs as tabs in one new window. Needs no permission in Chrome or
// Firefox. Call from a click handler; the caller keeps its input on failure.
export function openTabs(urls: string[]): Promise<chrome.windows.Window | undefined> {
  return chrome.windows.create({ url: urls })
}
