export type JsonStyle = 2 | 4 | 'minify'

export type JsonResult =
  { ok: true; output: string } | { ok: false; message: string; line?: number; column?: number }

// Converts a 0-based string offset to a 1-based line and column.
function locate(input: string, offset: number): { line: number; column: number } {
  const before = input.slice(0, offset)
  const line = before.split('\n').length
  return { line, column: offset - (before.lastIndexOf('\n') + 1) + 1 }
}

// Engines word and locate parse errors differently: V8 ends with "at position N
// (line L column C)" (older versions omit the line and column), SpiderMonkey ends
// with "at line L column C of the JSON data", and V8 reports truncated input with
// no position at all. V8 can quote the input inside its message, so match only
// these endings, never text that may be the user's.
function describeError(input: string, error: unknown): JsonResult {
  const message = (error as SyntaxError).message
  const lineColumn = /line (\d+) column (\d+)(?:\)| of the JSON data)$/.exec(message)
  if (lineColumn)
    return { ok: false, message, line: Number(lineColumn[1]), column: Number(lineColumn[2]) }
  const position = / at position (\d+)$/.exec(message)
  if (position) return { ok: false, message, ...locate(input, Number(position[1])) }
  if (message === 'Unexpected end of JSON input') {
    return { ok: false, message, ...locate(input, input.length) }
  }
  return { ok: false, message }
}

// Re-emits already-validated JSON text with new whitespace. Tokens are copied
// verbatim, so number literals, string escapes, key order, and duplicate keys
// are never altered (a parse/stringify round trip would change all of them).
function reindent(input: string, style: JsonStyle): string {
  const unit = style === 'minify' ? '' : ' '.repeat(style)
  const newline = (depth: number) => (style === 'minify' ? '' : '\n' + unit.repeat(depth))
  const isSpace = (c: string) => c === ' ' || c === '\t' || c === '\n' || c === '\r'
  let out = ''
  let depth = 0
  let i = 0
  while (i < input.length) {
    const c = input[i]
    if (isSpace(c)) {
      i++
    } else if (c === '"') {
      let j = i + 1
      while (input[j] !== '"') j += input[j] === '\\' ? 2 : 1
      out += input.slice(i, j + 1)
      i = j + 1
    } else if (c === '{' || c === '[') {
      let j = i + 1
      while (isSpace(input[j])) j++
      if (input[j] === (c === '{' ? '}' : ']')) {
        out += c + input[j]
        i = j + 1
      } else {
        depth++
        out += c + newline(depth)
        i++
      }
    } else if (c === '}' || c === ']') {
      depth--
      out += newline(depth) + c
      i++
    } else if (c === ',') {
      out += ',' + newline(depth)
      i++
    } else if (c === ':') {
      out += style === 'minify' ? ':' : ': '
      i++
    } else {
      let j = i
      while (j < input.length && !isSpace(input[j]) && !',:]}'.includes(input[j])) j++
      out += input.slice(i, j)
      i = j
    }
  }
  return out
}

export function formatJson(input: string, style: JsonStyle): JsonResult {
  if (input.trim() === '') return { ok: true, output: '' }
  try {
    JSON.parse(input)
  } catch (error) {
    return describeError(input, error)
  }
  return { ok: true, output: reindent(input, style) }
}
