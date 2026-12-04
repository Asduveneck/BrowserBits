import { describe, expect, it } from 'vitest'
import { formatMarkdownLink } from './pageLink'

describe('formatMarkdownLink', () => {
  const url = 'https://example.com/docs?utm_source=test&x=1#section'
  it.each([
    ['BrowserBits Documentation', 'BrowserBits Documentation'],
    ['  Documentation  ', 'Documentation'],
    ['BrowserBits\n\t  Documentation', 'BrowserBits Documentation'],
    ['Docs [draft]', 'Docs \\[draft\\]'],
    ['C:\\', 'C:\\\\'],
    ['<img src=x onerror=alert(1)>', '\\<img src=x onerror=alert(1)\\>'],
    ['![x](https://t.example/p.gif)', '!\\[x\\](https://t.example/p.gif)'],
    ['a \\[b]', 'a \\\\\\[b\\]'],
    ['', 'example.com'],
    [' \n\t ', 'example.com'],
  ])('formats title %j', (title, expected) => {
    expect(formatMarkdownLink({ title, url })).toBe(`[${expected}](${url})`)
  })
  it('preserves the exact URL including encoding and parameters', () => {
    const exact = 'https://EXAMPLE.com/a%20b?x=%2f&utm_source=copy#part'
    expect(formatMarkdownLink({ title: 'Page', url: exact })).toBe(`[Page](${exact})`)
  })
  it('keeps balanced parentheses in a plain destination', () => {
    const wiki = 'https://en.wikipedia.org/wiki/Mercury_(planet)'
    expect(formatMarkdownLink({ title: 'Mercury', url: wiki })).toBe(`[Mercury](${wiki})`)
  })
  it.each([
    ['https://example.com/a)b', '<https://example.com/a)b>'],
    ['https://example.com/(a', '<https://example.com/(a>'],
    ['https://example.com/a b', '<https://example.com/a b>'],
    ['https://example.com/a b<c>', '<https://example.com/a b%3Cc%3E>'],
  ])('uses an angle-bracket destination for %j', (url, destination) => {
    expect(formatMarkdownLink({ title: 'Page', url })).toBe(`[Page](${destination})`)
  })
})
