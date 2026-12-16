import { describe, expect, it } from 'vitest'
import { formatUrlList, MAX_URL_ITEMS, parseUrlList } from './urlList'

describe('parseUrlList', () => {
  it('splits on mixed whitespace but not commas', () => {
    const r = parseUrlList('https://a.com/x\nhttps://b.com/y,z\t https://c.com\r\nhttps://d.com')
    expect(r.urls).toEqual([
      'https://a.com/x',
      'https://b.com/y,z',
      'https://c.com/',
      'https://d.com/',
    ])
  })

  it('extracts markdown links and autolinks', () => {
    const r = parseUrlList('[My site](https://a.com/p) <https://b.com/> - [x](<https://c.com/q>)')
    expect(r.urls).toEqual(['https://a.com/p', 'https://b.com/', 'https://c.com/q'])
    expect(r.invalid).toEqual([{ token: '-', reason: 'add https://' }])
  })

  it('rejects non-http schemes', () => {
    const r = parseUrlList('javascript:alert(1) chrome://settings file:///etc/passwd')
    expect(r.urls).toEqual([])
    expect(r.invalid.map((i) => i.token)).toEqual([
      'javascript:alert(1)',
      'chrome://settings',
      'file:///etc/passwd',
    ])
    expect(r.invalid.every((i) => i.reason.includes('http'))).toBe(true)
  })

  it('reports bare domains with a hint', () => {
    const r = parseUrlList('example.com example.com:8080/x')
    expect(r.invalid).toEqual([
      { token: 'example.com', reason: 'add https://' },
      { token: 'example.com:8080/x', reason: 'add https://' },
    ])
  })

  it('deduplicates by normalized href, keeping the first', () => {
    const r = parseUrlList('HTTPS://Example.com:443/a https://example.com/a https://example.com/b')
    expect(r.urls).toEqual(['https://example.com/a', 'https://example.com/b'])
    expect(r.duplicates).toBe(1)
  })

  it('keeps fragment- and query-distinct URLs in order', () => {
    const r = parseUrlList('https://a.com/#x https://a.com/#y https://a.com/?q=1 https://a.com/')
    expect(r.urls).toEqual([
      'https://a.com/#x',
      'https://a.com/#y',
      'https://a.com/?q=1',
      'https://a.com/',
    ])
    expect(r.duplicates).toBe(0)
  })

  it('removes tracking parameters before deduplicating', () => {
    const input = 'https://a.com/p?utm_source=x https://a.com/p?fbclid=1 https://a.com/p'
    expect(parseUrlList(input).urls).toHaveLength(3)
    const r = parseUrlList(input, { removeTracking: true })
    expect(r.urls).toEqual(['https://a.com/p'])
    expect(r.duplicates).toBe(2)
  })

  it('caps at 5,000 items and reports the rest as skipped', () => {
    const input = Array.from({ length: MAX_URL_ITEMS + 3 }, (_, i) => `https://a.com/${i}`).join(
      ' ',
    )
    const r = parseUrlList(input)
    expect(r.urls).toHaveLength(MAX_URL_ITEMS)
    expect(r.skipped).toBe(3)
  })

  it('handles empty input', () => {
    expect(parseUrlList('  \n ')).toEqual({ urls: [], duplicates: 0, invalid: [], skipped: 0 })
  })
})

describe('formatUrlList', () => {
  it('formats lines and angle-form markdown lists', () => {
    expect(formatUrlList(['https://a.com/', 'https://b.com/'], 'lines')).toBe(
      'https://a.com/\nhttps://b.com/',
    )
    expect(formatUrlList(['https://a.com/'], 'markdown')).toBe('- <https://a.com/>')
  })
})
