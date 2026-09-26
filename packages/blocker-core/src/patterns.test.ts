import { describe, expect, it } from 'vitest'
import { matchesPattern, parsePattern } from './patterns'

describe('patterns', () => {
  it.each([
    ['EXAMPLE.com', 'example.com'],
    ['example.com.', 'example.com'],
    ['bücher.example/über', 'xn--bcher-kva.example/%C3%BCber'],
    ['example.com/a/../news', 'example.com/news'],
    ['example.com/%2F', 'example.com/%2F'],
    ['example.com/@user/a:b', 'example.com/@user/a:b'],
    ['localhost', 'localhost'],
  ])('normalizes %s', (input, expected) => {
    expect(parsePattern(input).normalized).toBe(expected)
  })

  it.each([
    '',
    ' https://example.com',
    'https://example.com',
    '//example.com',
    'example.com:443',
    'user@example.com',
    '*.example.com',
    'example.com/*',
    'example.com/?q=x',
    'example.com/#x',
    'example.com\\path',
    'example..com',
    '-example.com',
    'example-.com',
    'exa_mple.com',
    '127.0.0.1',
    '[::1]',
    '0x7f000001',
    '2130706433',
    `${'a'.repeat(64)}.com`,
  ])('rejects %s', (input) => expect(() => parsePattern(input)).toThrow())

  it.each([
    ['example.com', 'https://example.com', true],
    ['example.com', 'http://a.b.example.com:8080/path', true],
    ['example.com', 'https://EXAMPLE.COM./', true],
    ['example.com', 'https://notexample.com/', false],
    ['example.com', 'https://example.com.evil.test/', false],
    ['example.com', 'https://evil.test/?next=example.com', false],
    ['example.com/news', 'https://example.com/newsletter?x=1#two', true],
    ['example.com/news', 'https://example.com/News', false],
    ['example.com/news', 'https://example.com/?path=/news', false],
    ['example.com/%2F', 'https://example.com/%2Fchild', true],
    ['example.com/%2F', 'https://example.com/%2fchild', false],
    ['example.com/%2F', 'https://example.com//child', false],
    ['example.com', 'ftp://example.com/', false],
    ['example.com', 'not a url', false],
  ])('%s matches %s = %s', (pattern, url, expected) => {
    expect(matchesPattern(url, parsePattern(pattern))).toBe(expected)
  })
})
