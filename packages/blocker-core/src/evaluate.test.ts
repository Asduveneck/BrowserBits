import { describe, expect, it } from 'vitest'
import { evaluate, isEnforced, parsePolicy } from './index'
import { context, list } from './test-helpers'
import type { BlockList, Condition } from './types'

describe('conditions', () => {
  it.each<[Condition, boolean]>([
    [{ always: true }, true],
    [{ never: true }, false],
    [{ signal: 'phase', in: ['focus'] }, true],
    [{ not: { signal: 'phase', in: ['break'] } }, true],
    [{ all: [{ always: true }, { signal: 'phase', in: ['break'] }] }, false],
    [{ any: [{ never: true }, { not: { never: true } }] }, true],
  ])('evaluates %j', (condition, expected) => {
    expect(isEnforced(condition, { ...context, signals: { phase: 'focus' } })).toBe(expected)
  })
  it('does not silently hide missing signals under not or short circuits', () => {
    expect(() => isEnforced({ not: { signal: 'phase', in: ['focus'] } }, context)).toThrow('phase')
    expect(() =>
      isEnforced({ any: [{ always: true }, { signal: 'phase', in: ['focus'] }] }, context),
    ).toThrow('phase')
  })
})

describe('evaluation', () => {
  const decide = (lists: readonly BlockList[], url = 'https://example.com/news') =>
    evaluate(url, parsePolicy(lists, {}), context)
  it.each([
    [[], 'allow'],
    [[list()], 'hard'],
    [[list({ enforceWhen: { never: true } })], 'allow'],
    [[list({ mode: 'soft' })], 'soft'],
    [[list({ exceptions: ['example.com/news'] })], 'allow'],
    [[list(), list({ id: 'soft', mode: 'soft', patterns: ['example.com/news'] })], 'soft'],
    [[list(), list({ id: 'soft', mode: 'soft' })], 'hard'],
    [[list(), list({ id: 'exception', patterns: [], exceptions: ['example.com'] })], 'allow'],
    [
      [
        list(),
        list({
          id: 'off',
          patterns: [],
          exceptions: ['example.com'],
          enforceWhen: { never: true },
        }),
      ],
      'hard',
    ],
  ])('resolves active competing candidates', (lists, expected) => {
    expect(decide(lists).mode).toBe(expected)
    expect(decide([...lists].reverse()).mode).toBe(expected)
  })

  it('prefers hostname depth before path length', () => {
    expect(
      decide(
        [
          list({ patterns: ['news.example.com'] }),
          list({ id: 'soft', mode: 'soft', patterns: ['example.com/articles/long'] }),
        ],
        'https://news.example.com/articles/long',
      ).mode,
    ).toBe('hard')
  })
  it('resolves equal-mode ties lexically and ignores input order', () => {
    const lists = [list({ id: 'z' }), list({ id: 'a' })]
    expect(decide(lists)).toEqual({
      mode: 'hard',
      reason: 'pattern',
      match: { listId: 'a', pattern: 'example.com' },
    })
    expect(decide(lists)).toEqual(decide(lists.reverse()))
  })
  it('explains unsupported and invalid navigation', () => {
    expect(decide([list()], 'chrome://settings')).toEqual({
      mode: 'allow',
      reason: 'unsupported-url',
    })
    expect(decide([list()], '/relative')).toEqual({ mode: 'allow', reason: 'invalid-url' })
  })
  it('requires unused declared signals too', () => {
    const policy = parsePolicy([list()], { phase: ['focus'] })
    expect(() => evaluate('https://example.com', policy, context)).toThrow('context.signals.phase')
  })
})
