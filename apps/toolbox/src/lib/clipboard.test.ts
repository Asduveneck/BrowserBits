import { afterEach, expect, it, vi } from 'vitest'
import { copyPage } from './clipboard'

afterEach(() => vi.unstubAllGlobals())

it.each([
  ['url', 'https://example.com/?utm_source=test'],
  ['markdown', '[Docs \\[draft\\]](https://example.com/?utm_source=test)'],
] as const)('copies the %s value', async (format, expected) => {
  const writeText = vi.fn().mockResolvedValue(undefined)
  vi.stubGlobal('navigator', { clipboard: { writeText } })
  await copyPage({ title: ' Docs [draft] ', url: 'https://example.com/?utm_source=test' }, format)
  expect(writeText).toHaveBeenCalledWith(expected)
})

it('rejects on clipboard failure so the popup cannot report success', async () => {
  vi.stubGlobal('navigator', {
    clipboard: { writeText: vi.fn().mockRejectedValue(new Error('Denied')) },
  })
  await expect(copyPage({ title: 'Docs', url: 'https://example.com' }, 'url')).rejects.toThrow(
    'Denied',
  )
})

it.each([
  ['url', 'https://example.com/?x=%2f#part'],
  ['markdown', '[Docs](https://example.com/?x=%2f#part)'],
] as const)('applies selected tracking removal to %s copies', async (format, expected) => {
  const writeText = vi.fn().mockResolvedValue(undefined)
  vi.stubGlobal('navigator', { clipboard: { writeText } })
  await copyPage(
    { title: 'Docs', url: 'https://example.com/?utm_source=test&x=%2f#part' },
    format,
    true,
  )
  expect(writeText).toHaveBeenCalledWith(expected)
})
