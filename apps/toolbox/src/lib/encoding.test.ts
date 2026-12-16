import { describe, expect, it } from 'vitest'
import { decodeBase64, decodeUrlComponent, encodeBase64, encodeUrlComponent } from './encoding'

const samples = ['', 'hello world', 'héllo', '😀 emoji', '日本語のテキスト', 'a?b=c&d/e f']

function ok(r: { ok: boolean; output?: string }): string {
  if (!r.ok) throw new Error('expected ok')
  return r.output as string
}

describe('URL component', () => {
  it.each(samples)('round-trips %j', (s) => {
    expect(ok(decodeUrlComponent(ok(encodeUrlComponent(s))))).toBe(s)
  })
  it('encodes reserved characters', () => {
    expect(ok(encodeUrlComponent('&=?/ '))).toBe('%26%3D%3F%2F%20')
  })
  it('fails on malformed percent sequences', () => {
    expect(decodeUrlComponent('%')).toMatchObject({ ok: false })
    expect(decodeUrlComponent('%zz')).toMatchObject({ ok: false })
    expect(decodeUrlComponent('%E0%A4%A')).toMatchObject({ ok: false })
  })
  it('fails on unpaired surrogates when encoding', () => {
    expect(encodeUrlComponent('\ud800')).toMatchObject({ ok: false })
  })
})

describe('Base64', () => {
  it.each(samples)('round-trips %j in both alphabets', (s) => {
    expect(ok(decodeBase64(ok(encodeBase64(s, false))))).toBe(s)
    expect(ok(decodeBase64(ok(encodeBase64(s, true))))).toBe(s)
  })
  it('encodes UTF-8 bytes', () => {
    expect(ok(encodeBase64('日本', false))).toBe('5pel5pys')
  })
  it('uses the URL-safe alphabet without padding', () => {
    expect(ok(encodeBase64('??>>', false))).toBe('Pz8+Pg==')
    expect(ok(encodeBase64('??>>', true))).toBe('Pz8-Pg')
  })
  it('decodes either alphabet and missing padding', () => {
    expect(ok(decodeBase64('Pz8-Pg'))).toBe('??>>')
    expect(ok(decodeBase64('Pz8+Pg'))).toBe('??>>')
    expect(ok(decodeBase64('Pz8+Pg=='))).toBe('??>>')
  })
  it('ignores whitespace', () => {
    expect(ok(decodeBase64(' aGVs\n bG8g\td29y bGQ= '))).toBe('hello world')
  })
  it('rejects invalid characters and lengths', () => {
    expect(decodeBase64('aGV$bG8=')).toMatchObject({ ok: false })
    expect(decodeBase64('a=GVs')).toMatchObject({ ok: false })
    expect(decodeBase64('aGVsb')).toMatchObject({ ok: false })
  })
  it('rejects invalid UTF-8', () => {
    expect(decodeBase64('/w==')).toMatchObject({ ok: false })
  })
  it('handles large input without overflowing the stack', () => {
    const big = 'a'.repeat(1_000_000)
    expect(ok(decodeBase64(ok(encodeBase64(big, false))))).toBe(big)
  })
})
