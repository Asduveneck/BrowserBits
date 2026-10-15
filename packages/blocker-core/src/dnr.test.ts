import { describe, expect, it } from 'vitest'
import { compileToDnr, createGrant, evaluate, parsePolicy } from './index'
import { context, list } from './test-helpers'
import type { DnrPlan, DnrRuleTemplate, Grant } from './types'

const targets = {
  hardRedirectUrl: 'chrome-extension://blocker/blocked.html',
  softRedirectUrl: 'chrome-extension://blocker/reconsider.html',
}

/** Independent emitted-rule interpreter: no core matcher, ordering, or evaluator helpers. */
function simulate(plan: DnrPlan, input: string, tabId?: number) {
  let url: URL
  try {
    url = new URL(input)
  } catch {
    return { mode: 'allow' }
  }
  if (!['http:', 'https:'].includes(url.protocol)) return { mode: 'allow' }
  const actionRank = { allow: 3, block: 2, redirect: 1 }
  const matches = [...plan.dynamic, ...plan.session]
    .filter(
      (rule) =>
        rule.condition.resourceTypes.includes('main_frame') &&
        (!rule.condition.tabIds ||
          (tabId !== undefined && rule.condition.tabIds.includes(tabId))) &&
        new RegExp(
          rule.condition.regexFilter,
          rule.condition.isUrlFilterCaseSensitive ? '' : 'i',
        ).test(url.href),
    )
    .sort(
      (a, b) => b.priority - a.priority || actionRank[b.action.type] - actionRank[a.action.type],
    )
  const winner = matches[0]
  if (!winner) return { mode: 'allow' }
  const mode =
    winner.action.type === 'allow'
      ? 'allow'
      : winner.action.type === 'block'
        ? 'hard'
        : winner.action.redirect.url === targets.hardRedirectUrl
          ? 'hard'
          : 'soft'
  return { mode, match: winner.metadata.match, grantId: winner.metadata.grantId }
}

describe('DNR compilation', () => {
  const definitions = { phase: ['focus', 'break'] }
  const lists = [
    list({
      id: 'base',
      patterns: ['example.com', 'bücher.example', 'localhost'],
      exceptions: ['example.com/safe'],
    }),
    list({
      id: 'soft',
      mode: 'soft',
      patterns: [
        'example.com/news',
        'example.com/a+b',
        'example.com/%2F',
        'example.com/a.b',
        'example.com/@user/a:b',
      ],
      enforceWhen: { signal: 'phase', in: ['focus'] },
    }),
    list({ id: 'specific-host', patterns: ['news.example.com'] }),
    list({ id: 'specific-path', patterns: ['example.com/news/private'] }),
    list({ id: 'soft-tie', mode: 'soft', patterns: ['example.com/news'] }),
    list({ id: 'off', patterns: [], exceptions: ['example.com'], enforceWhen: { never: true } }),
  ]
  const policy = parsePolicy(lists, definitions)
  const current = { ...context, signals: { phase: 'focus' }, tabId: 7 }
  const grant = createGrant({
    id: 'g',
    url: 'https://example.com/news',
    policy,
    context: current,
    durationMs: 60_000,
  })

  it.each(['focus', 'break'])(
    'matches evaluator decisions in phase %s across URLs and tabs',
    (phase) => {
      const ctx = { ...current, signals: { phase } }
      const urls = [
        'https://example.com',
        'http://example.com:8080/news',
        'https://sub.example.com/news',
        'https://EXAMPLE.COM./news',
        'https://example.com/newsletter',
        'https://example.com/News',
        'https://example.com/safe',
        'https://example.com/news/private/a',
        'https://news.example.com/news',
        'https://example.com/a+b',
        'https://example.com/aaab',
        'https://example.com/a.b',
        'https://example.com/axb',
        'https://example.com/@user/a:b',
        'https://example.com/%2Fmore',
        'https://example.com/%2fmore',
        'https://example.com//more',
        'https://notexample.com/news',
        'https://example.com.evil.test/news',
        'https://unrelated.test/?u=example.com/news',
        'https://user:password@example.com/news',
        'https://bücher.example/über',
        'http://localhost:3000/',
        'ftp://example.com/news',
        'chrome://settings',
        'invalid',
      ]
      const plan = compileToDnr(policy, ctx, [grant], targets)
      for (const tabId of [7, 8, undefined]) {
        for (const url of urls) {
          const expected = evaluate(url, policy, { ...ctx, tabId }, [grant])
          const actual = simulate(plan, url, tabId)
          expect(actual.mode, `${url}, tab ${tabId}`).toBe(expected.mode)
          if ('match' in expected) expect(actual.match).toEqual(expected.match)
          if ('grantId' in expected) expect(actual.grantId).toBe(expected.grantId)
        }
      }
    },
  )

  it('matches a generated cross-product of overlapping rules', () => {
    const hosts = ['example.com', 'sub.example.com', 'deep.sub.example.com', 'badexample.com']
    const paths = ['', '/', '/x', '/xy', '/x/y', '/X', '/%2F', '/a+b']
    for (const mode of ['hard', 'soft'] as const) {
      const generated = parsePolicy(
        [
          list({ id: 'root', mode, patterns: ['example.com'] }),
          ...hosts.flatMap((hostname, i) =>
            paths.map((path, j) =>
              list({
                id: `${i}-${j}`,
                mode: (i + j) % 2 ? 'soft' : 'hard',
                patterns: [hostname + path],
                exceptions: j % 3 === 0 ? [hostname + path + 'safe'] : [],
              }),
            ),
          ),
        ],
        {},
      )
      const plan = compileToDnr(generated, context, [], targets)
      for (const host of hosts)
        for (const path of paths)
          for (const suffix of ['', 'safe', '/next']) {
            const url = `https://${host}:8443${path || '/'}${suffix}?ignored=1#ignored`
            expect(simulate(plan, url).mode, url).toBe(evaluate(url, generated, context).mode)
          }
    }
  })

  it('keeps rule keys and numeric precedence stable under input reordering', () => {
    const original = compileToDnr(policy, current, [grant], targets)
    const reversed = compileToDnr(
      parsePolicy(
        [...lists]
          .reverse()
          .map((entry) => ({ ...entry, patterns: [...entry.patterns].reverse() })),
        definitions,
      ),
      current,
      [grant],
      targets,
    )
    expect(reversed).toEqual(original)
    expect(new Set(original.dynamic.map((rule) => rule.key)).size).toBe(original.dynamic.length)
    expect(original.dynamic.every((rule) => !('id' in rule))).toBe(true)
  })
  it('agrees across a scheduled enforcement boundary and its global exception', () => {
    const policy = parsePolicy(
      [
        list({ id: 'soft', mode: 'soft' }),
        list({
          id: 'scheduled',
          exceptions: ['example.com/safe'],
          enforceWhen: {
            schedule: { days: [5], start: '09:00', end: '17:00' },
          },
        }),
      ],
      {},
    )
    for (const hour of [8, 9, 16, 17]) {
      const ctx = { ...context, now: new Date(2026, 8, 25, hour).getTime() }
      const plan = compileToDnr(policy, ctx, [], targets)
      for (const url of ['https://example.com', 'https://example.com/safe']) {
        expect(simulate(plan, url).mode).toBe(evaluate(url, policy, ctx).mode)
      }
    }
  })

  it('uses explicit ordering even when both modes redirect', () => {
    const tied = parsePolicy([list({ id: 'hard' }), list({ id: 'soft', mode: 'soft' })], {})
    const plan = compileToDnr(tied, context, [], targets)
    expect(plan.dynamic.every((rule) => rule.action.type === 'redirect')).toBe(true)
    expect(simulate(plan, 'https://example.com').mode).toBe('hard')
  })

  it('keeps grants beneath new hard and more-specific soft candidates', () => {
    for (const added of [
      list({ id: 'hard-tie', patterns: ['example.com/news'] }),
      list({ id: 'soft-path', mode: 'soft', patterns: ['example.com/news/deeper'] }),
      list({ id: 'aaa-soft-tie', mode: 'soft', patterns: ['example.com/news'] }),
    ]) {
      const updated = parsePolicy([...lists, added], definitions)
      const plan = compileToDnr(updated, current, [grant], targets)
      const url = 'https://example.com/news/deeper'
      expect(simulate(plan, url, 7).mode).toBe(added.mode)
      expect(simulate(plan, url, 7).mode).toBe(evaluate(url, updated, current, [grant]).mode)
    }
  })

  it('drops expired grants and deduplicates overlapping grants deterministically', () => {
    const second: Grant = { ...grant, id: 'a-first' }
    const plan = compileToDnr(policy, current, [grant, second], targets)
    expect(plan.session).toHaveLength(1)
    expect(simulate(plan, 'https://example.com/news', 7).grantId).toBe('a-first')
    expect(evaluate('https://example.com/news', policy, current, [grant, second])).toMatchObject({
      grantId: 'a-first',
    })
    expect(
      compileToDnr(policy, { ...current, now: grant.expiresAt }, [grant], targets).session,
    ).toEqual([])
    expect(() => compileToDnr(policy, current, [grant, grant], targets)).toThrow('duplicate ID')
  })

  it('allows hard fallback but requires a valid destination for active soft rules', () => {
    const hard = parsePolicy([list()], {})
    expect(compileToDnr(hard, context, [], {}).dynamic[0].action).toEqual({ type: 'block' })
    expect(() => compileToDnr(policy, current, [], {})).toThrow('softRedirectUrl')
    expect(() =>
      compileToDnr(hard, context, [], { hardRedirectUrl: 'javascript:alert(1)' }),
    ).toThrow('hardRedirectUrl')
    const firefox = 'moz-extension://0c9a8b7e-1f2d-4c3b-9a8e-7d6c5b4a3f21/blocked.html'
    expect(compileToDnr(hard, context, [], { hardRedirectUrl: firefox }).dynamic[0].action).toEqual(
      { type: 'redirect', redirect: { url: firefox } },
    )
    const off = parsePolicy([list({ mode: 'soft', enforceWhen: { never: true } })], {})
    expect(compileToDnr(off, context, [], {}).dynamic).toEqual([])
  })

  it('does not accidentally use an exception as a redirect', () => {
    const p = parsePolicy([list({ patterns: [], exceptions: ['example.com'] })], {})
    const rule: DnrRuleTemplate = compileToDnr(p, context, [], targets).dynamic[0]
    expect(rule.action).toEqual({ type: 'allow' })
    expect(rule.condition.resourceTypes).toEqual(['main_frame'])
  })

  it('matches the whole URL so a regex substitution can carry it', () => {
    const p = parsePolicy([list({ patterns: ['example.com/news'] })], {})
    const rule = compileToDnr(p, context, [], targets).dynamic[0]
    const url = 'https://sub.example.com:8443/news/a%2Fb?q=a%26b#frag'
    expect(new RegExp(rule.condition.regexFilter).exec(url)?.[0]).toBe(url)
  })
})
