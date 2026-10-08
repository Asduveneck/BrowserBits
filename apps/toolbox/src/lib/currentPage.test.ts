import { afterEach, expect, it, vi } from 'vitest'
import { getCurrentPage } from './currentPage'

afterEach(() => vi.unstubAllGlobals())

it('queries the active tab and maps title and exact URL', async () => {
  const query = vi.fn().mockResolvedValue([{ title: 'Docs', url: 'https://example.com/?x=%2f' }])
  vi.stubGlobal('chrome', { tabs: { query } })
  expect(await getCurrentPage()).toEqual({ title: 'Docs', url: 'https://example.com/?x=%2f' })
  expect(query).toHaveBeenCalledWith({ active: true, currentWindow: true })
})

it('maps an unavailable title to an empty title for the formatter fallback', async () => {
  vi.stubGlobal('chrome', {
    tabs: { query: vi.fn().mockResolvedValue([{ url: 'https://example.com' }]) },
  })
  expect(await getCurrentPage()).toEqual({ title: '', url: 'https://example.com' })
})

it.each([
  'chrome://settings',
  'chrome-extension://id/page.html',
  'file:///tmp/page',
  'invalid',
  undefined,
])('rejects unavailable or unsupported URL %j', async (url) => {
  vi.stubGlobal('chrome', { tabs: { query: vi.fn().mockResolvedValue([{ url }]) } })
  await expect(getCurrentPage()).rejects.toThrow()
})

it('handles an absent tab', async () => {
  vi.stubGlobal('chrome', { tabs: { query: vi.fn().mockResolvedValue([]) } })
  await expect(getCurrentPage()).rejects.toThrow('no available page URL')
})

it('propagates tab query failure to the popup error handler', async () => {
  vi.stubGlobal('chrome', {
    tabs: { query: vi.fn().mockRejectedValue(new Error('Access denied')) },
  })
  await expect(getCurrentPage()).rejects.toThrow('Access denied')
})
