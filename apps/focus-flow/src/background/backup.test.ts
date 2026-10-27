import { afterEach, describe, expect, it, vi } from 'vitest'
import { BACKUP_DEFAULTS } from '../lib/backup'
import { restoreBackup } from './backup'
import { loadActivity } from './activity'
import { blocker } from './state'

vi.mock('./activity', () => ({
  closeSegment: vi.fn(),
  loadActivity: vi.fn(),
  openPinnedSegment: vi.fn(),
}))
vi.mock('./alerts', () => ({ loadHealthyBreakSettings: vi.fn() }))
vi.mock('./state', () => ({ worker: { timer: {} }, blocker: { restoreSettings: vi.fn() } }))
vi.mock('./timer', () => ({ broadcast: vi.fn(), loadTimer: vi.fn(), saveTimerState: vi.fn() }))
afterEach(() => {
  vi.unstubAllGlobals()
  vi.clearAllMocks()
})
describe('restore backup', () => {
  it('validates before any storage write', async () => {
    const set = vi.fn()
    vi.stubGlobal('chrome', { storage: { local: { set } } })
    await expect(restoreBackup({})).rejects.toThrow()
    expect(set).not.toHaveBeenCalled()
    expect(loadActivity).not.toHaveBeenCalled()
  })
  it('writes all data together, pauses runtime state, and reloads worker caches', async () => {
    const set = vi.fn().mockResolvedValue(undefined)
    vi.stubGlobal('chrome', {
      storage: { local: { get: vi.fn().mockResolvedValue({ schemaVersion: 1 }), set } },
    })
    const data = structuredClone(BACKUP_DEFAULTS)
    data.timerState.running = true
    await restoreBackup({
      format: 'focus-flow-backup',
      version: 1,
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      data,
    })
    expect(set).toHaveBeenCalledTimes(1)
    expect(set).toHaveBeenCalledWith(
      expect.objectContaining({
        tasks: [],
        parkingItems: [],
        activeWorkSegment: null,
        timerAnchor: null,
        timerState: { ...data.timerState, running: false },
      }),
    )
    expect(loadActivity).toHaveBeenCalledOnce()
    expect(blocker.restoreSettings).toHaveBeenCalledWith(data.blockingSettings)
  })
  it('does not reload caches when storage rejects the replacement', async () => {
    vi.stubGlobal('chrome', {
      storage: {
        local: {
          get: vi.fn().mockResolvedValue({ schemaVersion: 1 }),
          set: vi.fn().mockRejectedValue(new Error('Quota exceeded')),
        },
      },
    })
    await expect(
      restoreBackup({
        format: 'focus-flow-backup',
        version: 1,
        schemaVersion: 1,
        exportedAt: new Date().toISOString(),
        data: BACKUP_DEFAULTS,
      }),
    ).rejects.toThrow('Quota exceeded')
    expect(loadActivity).not.toHaveBeenCalled()
  })
})
