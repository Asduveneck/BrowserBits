import { expect, it } from 'vitest'
import { createGrant } from '@browserbits/blocker-core'
import { blockingSnapshot, DEFAULT_BLOCKING_SETTINGS, readProgress } from '../lib/blocking'
import { chromeRules, diffRules, validatedDestination } from './blocking-rules'

const now = new Date(2026, 8, 26, 9).getTime()
const progress = readProgress(undefined, now)
const page = 'chrome-extension://test/blocked.html'
const focus = { running: true, mode: 'work' as const }
it('retains full escaped path/query in redirect substitution', () => {
  const settings = structuredClone(DEFAULT_BLOCKING_SETTINGS)
  settings.enabled = true
  settings.soft.patterns = ['example.com/news']
  const rules = chromeRules(
    settings,
    progress,
    blockingSnapshot(settings, progress, focus, now),
    [],
    page,
  )
  const rule = rules.dynamic[0]
  const url = 'https://sub.example.com:8443/news/a%2Fb?q=a%26b&url=https://other.com/x'
  expect(new RegExp(rule.condition.regexFilter!).exec(url)?.[0]).toBe(url)
  expect(rule.action.redirect?.regexSubstitution).toBe(`${page}#\\0`)
  expect(new RegExp(rule.condition.regexFilter!).test('https://example.com.evil/news')).toBe(false)
})
it('raises gate restrictions above more-specific soft rules and existing grants', () => {
  const settings = structuredClone(DEFAULT_BLOCKING_SETTINGS)
  settings.enabled = true
  settings.soft.patterns = ['example.com/news']
  settings.hard.patterns = ['example.com']
  settings.hard.requireSessions = true
  const snapshot = blockingSnapshot(settings, progress, focus, now)
  const grant = createGrant({
    id: 'old',
    url: 'https://example.com/news',
    policy: snapshot.policy,
    context: { ...snapshot.context, tabId: 2 },
    durationMs: 60_000,
  })
  const rules = chromeRules(settings, progress, snapshot, [grant], page)
  const gate = rules.dynamic.find((r) => !r.condition.regexFilter!.includes('news'))!
  expect(gate.priority).toBeGreaterThan(rules.session[0].priority!)
  expect(gate.priority).toBeGreaterThan(rules.dynamic.find((r) => r !== gate)!.priority!)
})
it('diffs full rule bodies with stable IDs across edits and input reordering', () => {
  const settings = structuredClone(DEFAULT_BLOCKING_SETTINGS)
  settings.enabled = true
  settings.soft.patterns = ['example.com', 'other.org']
  const first = chromeRules(
    settings,
    progress,
    blockingSnapshot(settings, progress, focus, now),
    [],
    page,
  ).dynamic
  settings.soft.patterns.reverse()
  const same = chromeRules(
    settings,
    progress,
    blockingSnapshot(settings, progress, focus, now),
    [],
    page,
  ).dynamic
  expect(diffRules(first, same)).toEqual({ removeRuleIds: [], addRules: [] })
  const changed = same.map((r) => ({ ...r, priority: r.priority! + 1 }))
  expect(diffRules(first, changed).removeRuleIds).toHaveLength(2)
  expect(diffRules(first, changed).addRules).toHaveLength(2)
})
it('rejects unsafe destination schemes and credentials', () => {
  for (const url of [
    'javascript:alert(1)',
    'chrome://settings',
    'https://u:p@example.com',
    'garbage',
  ])
    expect(() => validatedDestination(url)).toThrow()
  expect(validatedDestination('https://example.com/a%2Fb?q=%26')).toBe(
    'https://example.com/a%2Fb?q=%26',
  )
})

it('keeps scoped exceptions, gates, and DNR decisions consistent across overlapping lists', async () => {
  const { blockingDecision, parseBlockingSettings, policyForUrl } = await import('../lib/blocking')
  for (const softException of [false, true])
    for (const hardException of [false, true]) {
      for (const softGated of [false, true])
        for (const hardGated of [false, true]) {
          for (const hardActive of [false, true]) {
            const settings = structuredClone(DEFAULT_BLOCKING_SETTINGS)
            settings.enabled = true
            settings.soft.patterns = ['reddit.com', 'old.reddit.com/r/programming/comments']
            settings.hard.patterns = [
              'reddit.com/r/pro',
              'old.reddit.com/r/programming/comments/special',
            ]
            settings.soft.exceptions = softException ? ['reddit.com/r/programming/'] : []
            settings.hard.exceptions = hardException ? ['reddit.com/r/programming/'] : []
            settings.soft.requireSessions = softGated
            settings.hard.requireSessions = hardGated
            settings.hard.access = hardActive ? 'never' : 'time'
            settings.hard.unlockTime = '00:00'
            const parsed = parseBlockingSettings(settings)
            const snapshot = blockingSnapshot(parsed, progress, focus, now)
            for (const path of [
              '/r/programming',
              '/r/programming/',
              '/r/programming?sort=new',
              '/r/programming/comments/a',
              '/r/programming/comments/special/1',
              '/r/programminghumor',
              '/r/other',
            ]) {
              for (const host of ['reddit.com', 'old.reddit.com']) {
                const url = `https://${host}${path}`
                const decision = blockingDecision(parsed, progress, snapshot, url, 1, [])
                const grants =
                  decision.mode === 'soft'
                    ? [
                        createGrant({
                          id: 'bypass',
                          url,
                          policy: policyForUrl(snapshot.policy, url),
                          context: { ...snapshot.context, tabId: 1 },
                          durationMs: 60_000,
                        }),
                      ]
                    : []
                for (const withGrants of [[], grants]) {
                  const plan = chromeRules(parsed, progress, snapshot, withGrants, page)
                  const matched = [...plan.dynamic, ...plan.session]
                    .filter(
                      (rule) =>
                        (!rule.condition.tabIds || rule.condition.tabIds.includes(1)) &&
                        new RegExp(rule.condition.regexFilter!).test(url),
                    )
                    .sort(
                      (a, b) =>
                        b.priority! - a.priority! ||
                        Number(b.action.type === 'allow') - Number(a.action.type === 'allow'),
                    )
                  const expected = blockingDecision(
                    parsed,
                    progress,
                    snapshot,
                    url,
                    1,
                    withGrants,
                  ).mode
                  expect(
                    matched[0]?.action.type ?? 'allow',
                    JSON.stringify({
                      softException,
                      hardException,
                      softGated,
                      hardGated,
                      hardActive,
                      url,
                      expected,
                    }),
                  ).toBe(expected === 'allow' ? 'allow' : 'redirect')
                }
              }
            }
          }
        }
    }
})
