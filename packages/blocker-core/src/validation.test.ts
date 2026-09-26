import { describe, expect, it } from 'vitest'
import { parsePolicy, validateContext } from './validation'
import { context, list } from './test-helpers'

const signals = { phase: ['focus', 'break'] }

describe('policy validation', () => {
  it('copies, normalizes and freezes caller-owned configuration', () => {
    const patterns = ['EXAMPLE.com', 'example.com']
    const policy = parsePolicy([list({ patterns })], signals)
    patterns.push('other.com')
    signals.phase.push('idle')
    expect(policy.lists[0].patterns).toEqual(['example.com'])
    expect(policy.signals.phase).toEqual(['focus', 'break'])
    signals.phase.pop()
    expect(Object.isFrozen(policy.lists[0].enforceWhen)).toBe(true)
    expect(Object.isFrozen(policy.lists)).toBe(true)
  })

  it('accepts empty policies and lists', () => {
    expect(parsePolicy([], {}).lists).toEqual([])
    expect(parsePolicy([list({ patterns: [] })], {}).lists[0].patterns).toEqual([])
  })
  it('rejects sparse arrays rather than silently retaining unvalidated holes', () => {
    expect(() => parsePolicy(Array(1), {})).toThrow('lists[0]')
    expect(() => parsePolicy([list({ patterns: Array(1) })], {})).toThrow('patterns[0]')
  })

  it.each([
    [{ always: false }, 'enforceWhen.always'],
    [{ always: true, never: true }, 'enforceWhen'],
    [{ all: [] }, 'enforceWhen.all'],
    [{ any: [] }, 'enforceWhen.any'],
    [{ signal: 'unknown', in: ['focus'] }, 'enforceWhen.signal'],
    [{ signal: 'phase', in: [] }, 'enforceWhen.in'],
    [{ signal: 'phase', in: ['missing'] }, 'enforceWhen.in[0]'],
    [{ schedule: { days: [], start: '09:00', end: '17:00' } }, 'schedule.days'],
    [{ schedule: { days: [7], start: '09:00', end: '17:00' } }, 'schedule.days[0]'],
    [{ schedule: { days: [1, 1], start: '09:00', end: '17:00' } }, 'schedule.days'],
    [{ schedule: { days: [1], start: '24:00', end: '17:00' } }, 'schedule.start'],
    [{ schedule: { days: [1], start: '9:00', end: '17:00' } }, 'schedule.start'],
    [{ schedule: { days: [1], start: '09:00', end: '09:00' } }, 'enforceWhen.schedule'],
    [{ unknown: true }, 'enforceWhen'],
    [null, 'enforceWhen'],
  ])('rejects malformed condition %j with a field path', (enforceWhen, path) => {
    expect(() => parsePolicy([{ ...list(), enforceWhen }], signals)).toThrow(path)
  })

  it.each([
    [null, 'lists'],
    [[{ ...list(), unexpected: true }], 'lists[0]'],
    [[list(), list()], 'lists[1].id'],
    [[{ ...list(), mode: 'allow' }], 'lists[0].mode'],
    [[list({ patterns: ['https://example.com'] })], 'lists[0].patterns[0]'],
  ])('rejects malformed list input', (input, path) => {
    expect(() => parsePolicy(input, {})).toThrow(path)
  })

  it('bounds recursive input and handles prototype-shaped signal names safely', () => {
    let condition: unknown = { always: true }
    for (let i = 0; i < 34; i++) condition = { not: condition }
    expect(() => parsePolicy([{ ...list(), enforceWhen: condition }], {})).toThrow('nesting')
    expect(() =>
      parsePolicy([list({ enforceWhen: { signal: 'toString', in: ['x'] } })], {}),
    ).toThrow('undeclared signal')
    const policy = parsePolicy(
      [list({ enforceWhen: { signal: '__proto__', in: ['yes'] } })],
      JSON.parse('{"__proto__":["yes"]}'),
    )
    expect(() =>
      validateContext({ ...context, signals: JSON.parse('{"__proto__":"yes"}') }, policy.signals),
    ).not.toThrow()
  })

  it('requires all declared signals and rejects extra or unknown runtime values', () => {
    const contexts: Record<string, string>[] = [
      {},
      { phase: 'other' },
      { phase: 'focus', extra: 'x' },
    ]
    for (const values of contexts) {
      expect(() => validateContext({ ...context, signals: values }, signals)).toThrow(
        'context.signals',
      )
    }
    expect(() =>
      validateContext({ ...context, signals: { phase: 'focus' } }, signals),
    ).not.toThrow()
    expect(() => validateContext({ ...context, now: NaN }, {})).toThrow('context.now')
    expect(() => parsePolicy([], { phase: [] })).toThrow('signals.phase')
    expect(() => parsePolicy([], { phase: ['focus', 'focus'] })).toThrow('duplicate values')
  })
})
