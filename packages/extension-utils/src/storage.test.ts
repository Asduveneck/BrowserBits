import { describe, it, expect, beforeEach, vi } from 'vitest'
import { getStorage, setStorage, removeStorage } from './storage'

// chrome.storage.local is a Chrome API unavailable in Node.
// We stub just the surface area the storage helpers actually use.
const store: Record<string, unknown> = {}

beforeEach(() => {
  Object.keys(store).forEach((k) => delete store[k])
  vi.stubGlobal('chrome', {
    storage: {
      local: {
        get: vi.fn(async (key: string) => (key in store ? { [key]: store[key] } : {})),
        set: vi.fn(async (items: Record<string, unknown>) => Object.assign(store, items)),
        remove: vi.fn(async (key: string) => {
          delete store[key]
        }),
      },
    },
  })
})

describe('getStorage', () => {
  it('returns null when key is absent', async () => {
    expect(await getStorage('missing')).toBe(null)
  })

  it('returns the stored value when key exists', async () => {
    await setStorage('count', 42)
    expect(await getStorage<number>('count')).toBe(42)
  })
})

describe('setStorage / removeStorage', () => {
  it('persists a value that can be retrieved', async () => {
    await setStorage('label', 'hello')
    expect(await getStorage<string>('label')).toBe('hello')
  })

  it('removeStorage makes the key return null', async () => {
    await setStorage('temp', true)
    await removeStorage('temp')
    expect(await getStorage('temp')).toBe(null)
  })
})
