// Schema version of Focus Flow's storage.local data. It is independent of the
// manifest version: bump it only when the stored shape changes, and migrate the
// older data here before any loader reads it. Data saved before the marker
// existed counts as version 0; the loaders already accept those shapes.
export const STORAGE_VERSION = 1

/** Runs first on worker start. Only the worker writes `schemaVersion`. */
export async function migrateStorage() {
  const { schemaVersion } = await chrome.storage.local.get('schemaVersion')
  const stored = typeof schemaVersion === 'number' ? schemaVersion : 0
  // Data from a newer build is left as it is, so a downgrade never relabels it.
  if (stored >= STORAGE_VERSION) return
  await chrome.storage.local.set({ schemaVersion: STORAGE_VERSION })
}
