/**
 * Typed helpers around chrome.storage.local.
 * These are intentionally thin — just enough to get type safety and
 * avoid repeating the key-in-result pattern across extensions.
 */

export async function getStorage<T>(key: string): Promise<T | null> {
  const result = await chrome.storage.local.get(key)
  return key in result ? (result[key] as T) : null
}

export async function setStorage<T>(key: string, value: T): Promise<void> {
  await chrome.storage.local.set({ [key]: value })
}

export async function removeStorage(key: string): Promise<void> {
  await chrome.storage.local.remove(key)
}
