import { describe, expect, it } from 'vitest'
import { formatMarkdownLink } from './pageLink'

describe('formatMarkdownLink', () => {
  const url = 'https://example.com/docs?utm_source=test&x=1#section'
  it.each([
    ['BrowserBits Documentation', 'BrowserBits Documentation'],
    ['  Documentation  ', 'Documentation'],
    ['BrowserBits\n\t  Documentation', 'BrowserBits Documentation'],
    ['Docs [draft]', 'Docs \\[draft\\]'],
    ['', 'example.com'],
    [' \n\t ', 'example.com'],
  ])('formats title %j', (title, expected) => {
    expect(formatMarkdownLink({ title, url })).toBe(`[${expected}](${url})`)
  })
  it('preserves the exact URL including encoding and parameters', () => {
    const exact = 'https://EXAMPLE.com/a%20b?x=%2f&utm_source=copy#part'
    expect(formatMarkdownLink({ title: 'Page', url: exact })).toBe(`[Page](${exact})`)
  })
})
