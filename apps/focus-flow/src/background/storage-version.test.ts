import { afterEach, expect, it, vi } from 'vitest'
import { STORAGE_VERSION, migrateStorage } from './storage-version'

let set: ReturnType<typeof vi.fn>

function stubStorage(saved: Record<string, unknown>) {
  set = vi.fn(async () => {})
  vi.stubGlobal('chrome', { storage: { local: { get: vi.fn(async () => saved), set } } })
}

afterEach(() => vi.unstubAllGlobals())

it('marks unversioned data with the current version', async () => {
  stubStorage({ tasks: [] })
  await migrateStorage()
  expect(set).toHaveBeenCalledWith({ schemaVersion: STORAGE_VERSION })
})

it('leaves current data alone', async () => {
  stubStorage({ schemaVersion: STORAGE_VERSION })
  await migrateStorage()
  expect(set).not.toHaveBeenCalled()
})

it('never lowers the version written by a newer build', async () => {
  stubStorage({ schemaVersion: STORAGE_VERSION + 1 })
  await migrateStorage()
  expect(set).not.toHaveBeenCalled()
})
