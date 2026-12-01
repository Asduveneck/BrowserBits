import { BACKUP_DEFAULTS, BACKUP_KEYS, parseBackup } from '../lib/backup'
import { closeSegment, loadActivity, openPinnedSegment } from './activity'
import { loadHealthyBreakSettings } from './alerts'
import { blocker, worker } from './state'
import { STORAGE_VERSION } from './storage-version'
import { broadcast, loadTimer, saveTimerState } from './timer'

export async function exportBackup() {
  const now = Date.now()
  await closeSegment(now)
  try {
    await saveTimerState()
    const saved = await chrome.storage.local.get([...BACKUP_KEYS, 'schemaVersion'])
    if (saved.schemaVersion !== STORAGE_VERSION)
      throw new Error('This data requires a newer Focus Flow version.')
    const backup = parseBackup(
      {
        format: 'focus-flow-backup',
        version: 1,
        schemaVersion: STORAGE_VERSION,
        exportedAt: new Date(now).toISOString(),
        data: { ...BACKUP_DEFAULTS, ...saved },
      },
      STORAGE_VERSION,
    )
    return backup
  } finally {
    await openPinnedSegment()
  }
}

export async function restoreBackup(input: unknown) {
  const backup = parseBackup(input, STORAGE_VERSION)
  const { schemaVersion } = await chrome.storage.local.get('schemaVersion')
  if (schemaVersion > STORAGE_VERSION)
    throw new Error('This data requires a newer Focus Flow version.')
  const now = Date.now()
  // One storage write replaces all durable user data. Runtime anchors and grants
  // belong to this browser session, never to a portable backup.
  await chrome.storage.local.set({
    ...backup.data,
    timerState: { ...(backup.data.timerState as object), running: false },
    activeWorkSegment: null,
    timerAnchor: null,
    lastTickAt: now,
  })
  await loadTimer(now)
  await loadActivity()
  await loadHealthyBreakSettings()
  await blocker.restoreSettings(backup.data.blockingSettings)
  broadcast({ type: 'SESSION_CHANGE', state: { ...worker.timer } })
  return { ok: true }
}
