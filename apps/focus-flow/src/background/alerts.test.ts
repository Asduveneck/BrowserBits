import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { playAlert } from '../lib/alertSound'
import { notifySessionEnd, updateHealthyBreakSettings } from './alerts'

vi.mock('../lib/alertSound', () => ({ playAlert: vi.fn() }))

let create: ReturnType<typeof vi.fn>
let createDocument: ReturnType<typeof vi.fn>

function stubBrowser(scheme: 'chrome-extension' | 'moz-extension', offscreen: boolean) {
  create = vi.fn()
  createDocument = vi.fn(async () => {})
  vi.stubGlobal('chrome', {
    storage: { local: { set: vi.fn(async () => {}) } },
    notifications: { create },
    runtime: {
      getURL: (path: string) => `${scheme}://test/${path}`,
      sendMessage: vi.fn(async () => {}),
    },
    ...(offscreen
      ? { offscreen: { createDocument, Reason: { AUDIO_PLAYBACK: 'AUDIO_PLAYBACK' } } }
      : {}),
  })
}

beforeEach(() => vi.mocked(playAlert).mockClear())
afterEach(() => vi.unstubAllGlobals())

it('marks quiet break alerts silent in Chrome', async () => {
  stubBrowser('chrome-extension', true)
  await updateHealthyBreakSettings({ enabled: true, notificationLevel: 'quiet' })
  notifySessionEnd('short_break', 'sound')
  expect(create.mock.calls[0][1]).toMatchObject({ silent: true })
})

it('omits the silent option Firefox rejects', async () => {
  stubBrowser('moz-extension', false)
  await updateHealthyBreakSettings({ enabled: true, notificationLevel: 'quiet' })
  notifySessionEnd('short_break', 'sound')
  expect(create.mock.calls[0][1]).not.toHaveProperty('silent')
})

it('plays the loud alert through the offscreen document in Chrome', async () => {
  stubBrowser('chrome-extension', true)
  await updateHealthyBreakSettings({ enabled: true, notificationLevel: 'loud' })
  notifySessionEnd('short_break', 'sound')
  await vi.waitFor(() => expect(chrome.runtime.sendMessage).toHaveBeenCalled())
  expect(createDocument).toHaveBeenCalled()
  expect(playAlert).not.toHaveBeenCalled()
})

it('plays the loud alert in the background page without offscreen', async () => {
  stubBrowser('moz-extension', false)
  await updateHealthyBreakSettings({ enabled: true, notificationLevel: 'loud' })
  notifySessionEnd('short_break', 'sound')
  expect(playAlert).toHaveBeenCalledOnce()
})
