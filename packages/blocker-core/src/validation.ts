import { parsePattern } from './patterns'
import type {
  BlockList,
  Condition,
  EvaluationContext,
  Policy,
  Schedule,
  SignalDefinitions,
} from './types'

function fail(path: string, message: string): never {
  throw new Error(`${path}: ${message}`)
}

function object(value: unknown, path: string): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(path, 'expected an object')
  return value as Record<string, unknown>
}

function keys(value: Record<string, unknown>, expected: readonly string[], path: string): void {
  if (
    Object.keys(value).length !== expected.length ||
    expected.some((key) => !Object.hasOwn(value, key))
  ) {
    fail(path, `expected exactly ${expected.join(', ')}`)
  }
}

function array(value: unknown, path: string, nonempty = true): unknown[] {
  if (!Array.isArray(value) || (nonempty && value.length === 0))
    fail(path, 'expected a nonempty array')
  return Array.from(value)
}

function string(value: unknown, path: string): string {
  if (typeof value !== 'string' || !value.trim()) fail(path, 'expected a nonempty string')
  return value
}

function strings(value: unknown, path: string, nonempty = true): string[] {
  return array(value, path, nonempty).map((entry, i) => string(entry, `${path}[${i}]`))
}

function parseSignals(input: unknown): SignalDefinitions {
  const value = object(input, 'signals')
  return Object.freeze(
    Object.fromEntries(
      Object.entries(value).map(([name, values]) => {
        string(name, 'signals.name')
        const parsed = strings(values, `signals.${name}`)
        if (new Set(parsed).size !== parsed.length) fail(`signals.${name}`, 'duplicate values')
        return [name, Object.freeze(parsed)]
      }),
    ),
  )
}

function schedule(input: unknown, path: string): Schedule {
  const value = object(input, path)
  keys(value, ['days', 'start', 'end'], path)
  const days = array(value.days, `${path}.days`).map((day, i) => {
    if (typeof day !== 'number' || !Number.isInteger(day) || day < 0 || day > 6) {
      fail(`${path}.days[${i}]`, 'expected weekday 0–6')
    }
    return day
  })
  if (new Set(days).size !== days.length) fail(`${path}.days`, 'duplicate days')
  const start = string(value.start, `${path}.start`)
  const end = string(value.end, `${path}.end`)
  for (const [key, time] of [
    ['start', start],
    ['end', end],
  ]) {
    if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time)) fail(`${path}.${key}`, 'expected HH:MM')
  }
  if (start === end) fail(path, 'start and end must differ')
  return Object.freeze({ days: Object.freeze(days.sort()), start, end })
}

function condition(input: unknown, signals: SignalDefinitions, path: string, depth = 0): Condition {
  if (depth > 32) fail(path, 'condition nesting exceeds 32')
  const value = object(input, path)
  let parsed: Condition
  if (Object.hasOwn(value, 'signal')) {
    keys(value, ['signal', 'in'], path)
    const signal = string(value.signal, `${path}.signal`)
    if (!Object.hasOwn(signals, signal)) fail(`${path}.signal`, `undeclared signal ${signal}`)
    const values = strings(value.in, `${path}.in`)
    values.forEach((entry, i) => {
      if (!signals[signal].includes(entry)) fail(`${path}.in[${i}]`, `undeclared value ${entry}`)
    })
    parsed = { signal, in: Object.freeze([...new Set(values)].sort()) }
  } else if (Object.hasOwn(value, 'always') || Object.hasOwn(value, 'never')) {
    const key = Object.hasOwn(value, 'always') ? 'always' : 'never'
    keys(value, [key], path)
    if (value[key] !== true) fail(`${path}.${key}`, 'expected true')
    parsed = key === 'always' ? { always: true } : { never: true }
  } else if (Object.hasOwn(value, 'schedule')) {
    keys(value, ['schedule'], path)
    parsed = { schedule: schedule(value.schedule, `${path}.schedule`) }
  } else if (Object.hasOwn(value, 'not')) {
    keys(value, ['not'], path)
    parsed = { not: condition(value.not, signals, `${path}.not`, depth + 1) }
  } else if (Object.hasOwn(value, 'all') || Object.hasOwn(value, 'any')) {
    const key = Object.hasOwn(value, 'all') ? 'all' : 'any'
    keys(value, [key], path)
    const children = Object.freeze(
      array(value[key], `${path}.${key}`).map((entry, i) =>
        condition(entry, signals, `${path}.${key}[${i}]`, depth + 1),
      ),
    )
    parsed = key === 'all' ? { all: children } : { any: children }
  } else {
    fail(path, 'unknown condition')
  }
  return Object.freeze(parsed)
}

/** Input is an array of BlockList records, including an empty array. */
export function parsePolicy(input: unknown, definitions: SignalDefinitions): Policy {
  const signals = parseSignals(definitions)
  const ids = new Set<string>()
  const lists = array(input, 'lists', false).map((entry, i): BlockList => {
    const path = `lists[${i}]`
    const value = object(entry, path)
    keys(value, ['id', 'mode', 'enforceWhen', 'patterns', 'exceptions'], path)
    const id = string(value.id, `${path}.id`)
    if (ids.has(id)) fail(`${path}.id`, 'duplicate list ID')
    ids.add(id)
    if (value.mode !== 'hard' && value.mode !== 'soft')
      fail(`${path}.mode`, 'expected hard or soft')
    const patterns = (field: 'patterns' | 'exceptions') =>
      Object.freeze(
        [
          ...new Set(
            strings(value[field], `${path}.${field}`, false).map((entry, j) => {
              try {
                return parsePattern(entry).normalized
              } catch (error) {
                return fail(
                  `${path}.${field}[${j}]`,
                  error instanceof Error ? error.message : 'invalid pattern',
                )
              }
            }),
          ),
        ].sort(),
      )
    return Object.freeze({
      id,
      mode: value.mode,
      enforceWhen: condition(value.enforceWhen, signals, `${path}.enforceWhen`),
      patterns: patterns('patterns'),
      exceptions: patterns('exceptions'),
    })
  })
  return Object.freeze({ lists: Object.freeze(lists), signals })
}

export function validateContext(context: EvaluationContext, signals: SignalDefinitions): void {
  if (!Number.isFinite(context.now) || Math.abs(context.now) > 8.64e15) {
    fail('context.now', 'expected a valid Unix millisecond timestamp')
  }
  const values = object(context.signals, 'context.signals')
  for (const [name, allowed] of Object.entries(signals)) {
    if (
      !Object.hasOwn(values, name) ||
      typeof values[name] !== 'string' ||
      !allowed.includes(values[name])
    ) {
      fail(`context.signals.${name}`, 'missing or undeclared value')
    }
  }
  for (const name of Object.keys(values)) {
    if (!Object.hasOwn(signals, name)) fail(`context.signals.${name}`, 'undeclared signal')
  }
}
