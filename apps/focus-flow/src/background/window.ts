// The detached (pop-out) Focus Flow window.
let detachedWindowId: number | null = null
let backupWindowId: number | null = null

export function getDetachedWindowId(): number | null {
  return detachedWindowId
}

export function forgetDetachedWindow(windowId: number) {
  if (windowId === detachedWindowId) detachedWindowId = null
  if (windowId === backupWindowId) backupWindowId = null
}

/** Focus the existing backup window, or open a new one. */
export async function openBackupWindow(): Promise<number | null> {
  if (backupWindowId !== null) {
    try {
      await chrome.windows.update(backupWindowId, { focused: true })
      return backupWindowId
    } catch {
      backupWindowId = null
    }
  }
  const win = await chrome.windows.create({
    url: chrome.runtime.getURL('backup.html'),
    type: 'popup',
    width: 480,
    height: 560,
  })
  backupWindowId = win?.id ?? null
  return backupWindowId
}

/** Focus the existing detached window, or open a new one. */
export async function openDetachedWindow(): Promise<number | null> {
  if (detachedWindowId !== null) {
    try {
      await chrome.windows.update(detachedWindowId, { focused: true })
      return detachedWindowId
    } catch {
      // The window was closed without an onRemoved event reaching this worker.
      detachedWindowId = null
    }
  }
  const win = await chrome.windows.create({
    url: chrome.runtime.getURL('index.html'),
    type: 'popup',
    width: 420,
    height: 600,
  })
  detachedWindowId = win?.id ?? null
  return detachedWindowId
}
