// The optional `tabs` permission lets the side panel read the active tab's
// title and URL after every tab switch. Without it, activeTab grants access
// only to tabs where the user clicked the toolbar action.
const tabs: chrome.permissions.Permissions = { permissions: ['tabs'] }

export function hasTabAccess(): Promise<boolean> {
  return chrome.permissions.contains(tabs)
}

// Call directly from a click handler, before any await: both browsers require
// a user gesture to show the permission prompt.
export function requestTabAccess(): Promise<boolean> {
  return chrome.permissions.request(tabs)
}

export function removeTabAccess(): Promise<boolean> {
  return chrome.permissions.remove(tabs)
}

export function onTabAccessChange(listener: () => void): () => void {
  // Both are ordinary events with removeListener; @types/chrome 0.0.268 omits it.
  const events = [
    chrome.permissions.onAdded,
    chrome.permissions.onRemoved,
  ] as unknown as chrome.events.Event<() => void>[]
  events.forEach((event) => event.addListener(listener))
  return () => events.forEach((event) => event.removeListener(listener))
}
