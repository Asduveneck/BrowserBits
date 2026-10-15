import { beforeEach, afterEach, expect, it, vi } from 'vitest'
import { BlockingController } from './blocking'
import { DEFAULT_BLOCKING_SETTINGS, readProgress } from '../lib/blocking'
import type { BlockingProgress, BlockingSettings } from '../lib/blocking'
import type { TimerState } from '../types'

let settings: BlockingSettings
let progress: BlockingProgress
let timer: TimerState
let dynamic: chrome.declarativeNetRequest.Rule[]
let session: chrome.declarativeNetRequest.Rule[]
let local: Record<string, unknown>
let sessionData: Record<string, unknown>
let tabs: Map<number, chrome.tabs.Tab>
let controller: BlockingController
const page = 'chrome-extension://test/blocked.html'
const target = 'https://example.com/news/a%2Fb?q=a%26b'
const sender = () =>
  ({
    id: 'test',
    documentId: 'blocked-document',
    frameId: 0,
    tab: { id: 1 },
    url: `${page}#${target}`,
  }) as chrome.runtime.MessageSender
function blockedTab(id = 1) {
  tabs.set(id, { id, url: `${page}#${target}` } as chrome.tabs.Tab)
}
function makeController() {
  return new BlockingController(() => ({ timer, progress }))
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(2026, 8, 26, 9))
  settings = structuredClone(DEFAULT_BLOCKING_SETTINGS)
  settings.enabled = true
  settings.soft.patterns = ['example.com']
  progress = readProgress(undefined, Date.now())
  timer = { running: true, mode: 'work' } as TimerState
  local = { blockingSettings: settings }
  sessionData = {}
  dynamic = []
  session = []
  tabs = new Map()
  const storage = (data: Record<string, unknown>) => ({
    get: vi.fn(async (key: string) => ({ [key]: structuredClone(data[key]) })),
    set: vi.fn(async (patch: Record<string, unknown>) => {
      Object.assign(data, structuredClone(patch))
    }),
    remove: vi.fn(async (key: string) => {
      delete data[key]
    }),
  })
  vi.stubGlobal('chrome', {
    storage: { local: storage(local), session: storage(sessionData) },
    runtime: {
      id: 'test',
      getURL: (path: string) => `chrome-extension://test/${path}`,
      getContexts: vi.fn(async () =>
        [...tabs.values()]
          .filter((tab) => tab.url?.startsWith(`${page}#`))
          .map((tab) => ({
            contextType: 'TAB',
            documentId: 'blocked-document',
            tabId: tab.id,
            frameId: 0,
            documentUrl: tab.url,
          })),
      ),
      sendMessage: vi.fn(async () => {}),
    },
    alarms: { create: vi.fn(async () => {}) },
    permissions: { contains: vi.fn(async () => true) },
    tabs: {
      query: vi.fn(async () => [...tabs.values()].filter((tab) => tab.url?.startsWith('https:'))),
      get: vi.fn(async (id: number) => {
        const tab = tabs.get(id)
        if (!tab) throw new Error('Tab closed')
        return { ...tab }
      }),
      update: vi.fn(async (id: number, update: Partial<chrome.tabs.Tab>) => {
        tabs.set(id, { ...tabs.get(id), ...update } as chrome.tabs.Tab)
      }),
    },
    declarativeNetRequest: {
      MAX_NUMBER_OF_DYNAMIC_RULES: 5000,
      MAX_NUMBER_OF_SESSION_RULES: 5000,
      MAX_NUMBER_OF_REGEX_RULES: 1000,
      getDynamicRules: vi.fn(async () => structuredClone(dynamic)),
      getSessionRules: vi.fn(async () => structuredClone(session)),
      updateDynamicRules: vi.fn(
        async ({
          removeRuleIds = [],
          addRules = [],
        }: chrome.declarativeNetRequest.UpdateRuleOptions) => {
          dynamic = [...dynamic.filter((rule) => !removeRuleIds.includes(rule.id)), ...addRules]
        },
      ),
      updateSessionRules: vi.fn(
        async ({
          removeRuleIds = [],
          addRules = [],
        }: chrome.declarativeNetRequest.UpdateRuleOptions) => {
          session = [...session.filter((rule) => !removeRuleIds.includes(rule.id)), ...addRules]
        },
      ),
      isRegexSupported: vi.fn(async () => ({ isSupported: true })),
    },
  })
  controller = makeController()
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

it('grants in one tab, restores after worker suspension, expires and sweeps the open site', async () => {
  await controller.initialize()
  blockedTab()
  await controller.continue(sender(), target)
  expect(session).toHaveLength(1)
  expect(session[0].condition.tabIds).toEqual([1])
  expect(tabs.get(1)?.url).toBe(target)
  const resumed = makeController()
  await resumed.initialize()
  expect(session).toHaveLength(1)
  vi.advanceTimersByTime(300_000)
  await resumed.sync()
  expect(session).toHaveLength(0)
  expect(tabs.get(1)?.url).toBe(`${page}#${target}`)
})
it('clears grants on browser restart/update and tab closure', async () => {
  await controller.initialize()
  blockedTab()
  await controller.continue(sender(), target)
  await controller.closeTab(1)
  expect(session).toHaveLength(0)
  blockedTab()
  await controller.continue(sender(), target)
  await controller.clearGrants()
  expect(session).toHaveLength(0)
})
it('revokes grants when a daily/manual reset makes another overlapping list gated', async () => {
  settings.soft.patterns = ['example.com/news']
  settings.hard.patterns = ['example.com']
  settings.hard.requireSessions = true
  settings.hard.access = 'time'
  settings.hard.unlockTime = '00:00'
  progress.completed = 1
  await controller.initialize()
  blockedTab()
  await controller.continue(sender(), target)
  expect(session).toHaveLength(1)
  progress = { ...progress, completed: 0 }
  await controller.sync()
  expect(session).toHaveLength(0)
  expect(tabs.get(1)?.url).toBe(`${page}#${target}`)
  expect((await controller.inspect(sender(), target)).gated).toBe(true)
  await expect(controller.continue(sender(), target)).rejects.toThrow('still blocked')
})
it('reblocks open tabs when a running break is paused, without restoring stale grants', async () => {
  settings.soft.access = 'breaks'
  await controller.initialize()
  blockedTab()
  await controller.continue(sender(), target)
  timer = { ...timer, mode: 'short_break' }
  await controller.sync()
  expect(session).toHaveLength(0)
  expect(dynamic).toHaveLength(0)
  timer = { ...timer, running: false }
  await controller.sync()
  expect(dynamic).toHaveLength(1)
  expect(tabs.get(1)?.url).toBe(`${page}#${target}`)
})
it('does not redirect tabs that navigated while a sweep was in progress', async () => {
  tabs.set(1, { id: 1, url: target } as chrome.tabs.Tab)
  vi.mocked(chrome.tabs.get).mockResolvedValue({
    id: 1,
    url: 'https://elsewhere.com',
  } as chrome.tabs.Tab)
  await controller.initialize()
  expect(chrome.tabs.update).not.toHaveBeenCalled()
})
it('rejects missing permissions and unsupported patterns even during an allowance', async () => {
  await controller.initialize()
  const candidate = structuredClone(settings)
  candidate.soft.patterns.push('other.com')
  candidate.soft.access = 'time'
  candidate.soft.unlockTime = '00:00'
  vi.mocked(chrome.permissions.contains).mockImplementation(async () => false)
  await expect(controller.save(candidate)).rejects.toThrow('Site access')
  expect(controller.settings.soft.patterns).toEqual(['example.com'])
  vi.mocked(chrome.permissions.contains).mockImplementation(async () => true)
  vi.mocked(chrome.declarativeNetRequest.isRegexSupported).mockResolvedValue({ isSupported: false })
  await expect(controller.save(candidate)).rejects.toThrow('cannot enforce')
  expect(local.blockingSettings).toEqual(settings)
})
it('rejects excess regex rules before changing persisted settings', async () => {
  await controller.initialize()
  Object.assign(chrome.declarativeNetRequest, { MAX_NUMBER_OF_REGEX_RULES: 1 })
  const candidate = structuredClone(settings)
  candidate.hard.patterns = ['other.com']
  await expect(controller.save(candidate)).rejects.toThrow('regex limit')
  expect(local.blockingSettings).toEqual(settings)
})
it('rolls back a failed save and exposes runtime failures for retry', async () => {
  await controller.initialize()
  const candidate = structuredClone(settings)
  candidate.hard.patterns = ['other.com']
  vi.mocked(chrome.declarativeNetRequest.updateDynamicRules).mockRejectedValueOnce(
    new Error('Chrome update failed'),
  )
  await expect(controller.save(candidate)).rejects.toThrow('Chrome update failed')
  expect(controller.settings.hard.patterns).toEqual([])
  expect(dynamic).toHaveLength(1)
  vi.mocked(chrome.permissions.contains).mockImplementation(async () => false)
  await controller.sync()
  expect(controller.error).toContain('Site access')
  vi.mocked(chrome.permissions.contains).mockImplementation(async () => true)
  await controller.sync()
  expect(controller.error).toBeNull()
})
it('removes expired allows even if permission preflight fails', async () => {
  await controller.initialize()
  blockedTab()
  await controller.continue(sender(), target)
  vi.advanceTimersByTime(300_000)
  vi.mocked(chrome.permissions.contains).mockImplementation(async () => false)
  await controller.sync()
  expect(session).toHaveLength(0)
  expect(controller.error).toContain('Site access')
})
it('never navigates on grant installation failure and does not retain the failed grant', async () => {
  await controller.initialize()
  blockedTab()
  vi.mocked(chrome.declarativeNetRequest.updateSessionRules).mockRejectedValueOnce(
    new Error('Grant rejected'),
  )
  await expect(controller.continue(sender(), target)).rejects.toThrow('Grant rejected')
  expect(tabs.get(1)?.url).toBe(`${page}#${target}`)
  await controller.sync()
  expect(session).toHaveLength(0)
})
it('rejects forged senders, URLs, and navigating tabs', async () => {
  await controller.initialize()
  blockedTab()
  await expect(controller.continue({ ...sender(), frameId: 1 }, target)).rejects.toThrow(
    'blocked page',
  )
  await expect(controller.continue(sender(), 'https://different.com')).rejects.toThrow(
    'no longer matches',
  )
  await expect(controller.continue(sender(), 'javascript:alert(1)')).rejects.toThrow('HTTP(S)')
  tabs.set(1, { ...tabs.get(1), pendingUrl: 'https://other.com' } as chrome.tabs.Tab)
  await expect(controller.continue(sender(), target)).rejects.toThrow('navigating')
  expect(session).toHaveLength(0)
})

it('persists exceptions and grants soft access inside a gated hard-list exception', async () => {
  await controller.initialize()
  const next = structuredClone(settings)
  next.hard.patterns = ['example.com']
  next.hard.requireSessions = true
  next.hard.exceptions = ['example.com/news/']
  await controller.save(next)
  expect(local.blockingSettings).toEqual(next)
  blockedTab()
  const status = await controller.inspect(sender(), target)
  expect(status.mode).toBe('soft')
  expect(status.gated).toBe(false)
  await controller.continue(sender(), target)
  expect(session.length).toBeGreaterThan(0)
  expect(tabs.get(1)?.url).toBe(target)
  const recovered = makeController()
  await recovered.initialize()
  expect(recovered.settings.hard.exceptions).toEqual(['example.com/news/'])
  expect(tabs.get(1)?.url).toBe(target)
})

it('shows the soft prompt and grants access when Chrome omits the tab URL', async () => {
  await controller.initialize()
  blockedTab()
  vi.mocked(chrome.tabs.get).mockImplementation(async (id) => ({ id }) as chrome.tabs.Tab)
  expect((await controller.inspect(sender(), target)).mode).toBe('soft')
  await controller.continue(sender(), target)
  expect(session).toHaveLength(1)
  expect(tabs.get(1)?.url).toBe(target)
})
it('uses the live extension document when the tab URL still reports the original site', async () => {
  await controller.initialize()
  blockedTab()
  vi.mocked(chrome.tabs.get).mockImplementation(
    async (id) => ({ id, url: target }) as chrome.tabs.Tab,
  )
  expect((await controller.inspect(sender(), target)).mode).toBe('soft')
  await controller.continue(sender(), target)
  expect(session).toHaveLength(1)
})
it('rejects a stale document even if the tab URL still matches the blocked page', async () => {
  await controller.initialize()
  blockedTab()
  vi.mocked(chrome.runtime.getContexts).mockImplementation(async () => [])
  await expect(controller.continue(sender(), target)).rejects.toThrow('no longer active')
  expect(session).toHaveLength(0)
  expect(tabs.get(1)?.url).toBe(`${page}#${target}`)
})
it('only allows breaks when configured, running, and the session requirement is met', async () => {
  settings.soft.access = 'breaks'
  timer = { ...timer, mode: 'short_break', running: true }
  await controller.initialize()
  blockedTab()
  expect((await controller.inspect(sender(), target)).mode).toBe('allow')
  timer = { ...timer, running: false }
  await controller.sync()
  expect((await controller.inspect(sender(), target)).mode).toBe('soft')
  timer = { ...timer, running: true }
  await controller.save({
    ...settings,
    soft: { ...settings.soft, requireSessions: true, sessions: 1 },
  })
  expect(await controller.inspect(sender(), target)).toMatchObject({ mode: 'hard', gated: true })
  progress.completed = 1
  await controller.sync()
  expect((await controller.inspect(sender(), target)).mode).toBe('allow')
})
