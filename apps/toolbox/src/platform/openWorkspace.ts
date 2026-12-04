// Firefox has no chrome.sidePanel; its equivalent is the sidebar, opened with
// sidebarAction (declared as `sidebar_action` in the Firefox manifest).
// @types/chrome does not describe it, so declare only what is used.
declare const browser: { sidebarAction?: { open(): Promise<void> } } | undefined

// Opens the workspace panel. Call directly from a click handler, before any
// await: both browsers require a user gesture.
export function openWorkspace(windowId: number): Promise<void> {
  if (chrome.sidePanel) return chrome.sidePanel.open({ windowId })
  const sidebar = typeof browser === 'undefined' ? undefined : browser.sidebarAction
  if (sidebar) return sidebar.open()
  return Promise.reject(new Error('This browser has no side panel.'))
}
