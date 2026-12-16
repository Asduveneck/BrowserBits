import { describe, expect, it } from 'vitest'
import { formatJson, type JsonStyle } from './json'

function out(input: string, style: JsonStyle): string {
  const result = formatJson(input, style)
  if (!result.ok) throw new Error(result.message)
  return result.output
}

describe('formatJson', () => {
  const input = '{"a":1,"b":[true,null,"x"],"c":{"d":2}}'

  it('formats with 2 spaces', () => {
    expect(out(input, 2)).toBe(
      '{\n  "a": 1,\n  "b": [\n    true,\n    null,\n    "x"\n  ],\n  "c": {\n    "d": 2\n  }\n}',
    )
  })

  it('formats with 4 spaces', () => {
    expect(out('[1,{"a":2}]', 4)).toBe('[\n    1,\n    {\n        "a": 2\n    }\n]')
  })

  it('minifies', () => {
    expect(out('{\n  "a" : 1,\n  "b" : [ 1, 2 ]\n}', 'minify')).toBe('{"a":1,"b":[1,2]}')
  })

  it('keeps nested empty objects and arrays compact', () => {
    expect(out('{"a":{},"b":[ ],"c":[{}]}', 2)).toBe(
      '{\n  "a": {},\n  "b": [],\n  "c": [\n    {}\n  ]\n}',
    )
    expect(out('{ }', 2)).toBe('{}')
    expect(out('[]', 'minify')).toBe('[]')
  })

  it('accepts top-level primitives', () => {
    expect(out(' 42 ', 2)).toBe('42')
    expect(out('"hi"', 'minify')).toBe('"hi"')
    expect(out('null', 4)).toBe('null')
  })

  it('leaves Unicode and escaped strings unchanged', () => {
    const text = '{"k\\u00e9y":"\\u00e9 é 日本 😀 \\n \\" \\\\ \\/ { , : ]"}'
    expect(out(text, 'minify')).toBe(text)
    expect(out(text, 2)).toBe('{\n  "k\\u00e9y": "\\u00e9 é 日本 😀 \\n \\" \\\\ \\/ { , : ]"\n}')
  })

  it('reproduces number literals exactly', () => {
    const text = '[12345678901234567890,1.0e3,-0,0.10,1E+2]'
    expect(out(text, 'minify')).toBe(text)
    expect(out(text, 2)).toContain('12345678901234567890')
    expect(out(text, 2)).toContain('1.0e3')
  })

  it('keeps key order and duplicate keys as written', () => {
    expect(out('{"b":1,"1":2,"a":3,"a":4}', 'minify')).toBe('{"b":1,"1":2,"a":3,"a":4}')
  })

  it('round-trips back to the original minified text', () => {
    expect(out(out(input, 4), 'minify')).toBe(input)
  })

  it('treats whitespace-only input as empty, not an error', () => {
    expect(formatJson('', 2)).toEqual({ ok: true, output: '' })
    expect(formatJson(' \n\t ', 'minify')).toEqual({ ok: true, output: '' })
  })

  it('reports a trailing comma with a location', () => {
    expect(formatJson('{"a":1,}', 2)).toMatchObject({ ok: false, line: 1, column: 8 })
  })

  it('reports single quotes with a location', () => {
    expect(formatJson("{'a':1}", 2)).toMatchObject({ ok: false, line: 1, column: 2 })
  })

  it('reports truncated input with a location', () => {
    expect(formatJson('{\n  "a": [1, 2', 2)).toMatchObject({ ok: false, line: 2, column: 13 })
    expect(formatJson('tru', 2)).toMatchObject({ ok: false, line: 1, column: 4 })
  })

  it('does not read a location from input quoted in the error message', () => {
    // V8: Unexpected token 'N', "["position 3", NaN]" is not valid JSON
    const result = formatJson('["position 3", NaN]', 2)
    expect(result).toMatchObject({ ok: false })
    expect(result).not.toHaveProperty('line')
  })
})
