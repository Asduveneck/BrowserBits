import { describe, expect, it } from 'vitest'
import { decisionForUrl, originsFor, parseSettings, snapshot, statusFor, targetKey } from './model'
import type { Rule, RuntimeState, Settings } from './model'

const rule = (overrides: Partial<Rule> = {}): Rule => ({
  id: 'reddit',
  target: { type: 'domain', domain: 'reddit.com' },
  conditions: [],
  action: { type: 'block' },
  enabled: true,
  ...overrides,
})

const settings = (rules: readonly Rule[]): Settings => ({ version: 1, enabled: true, rules })
const runtime = (overrides: Partial<RuntimeState> = {}): RuntimeState => ({
  deepWorkEndsAt: null,
  overrides: [],
  ...overrides,
})

describe('Attention Guard model', () => {
  it('normalizes domain targets while parsing settings', () => {
    const parsed = parseSettings(
      settings([rule({ target: { type: 'domain', domain: 'Reddit.COM.' } })]),
    )

    expect(parsed.rules[0].target).toEqual({ type: 'domain', domain: 'reddit.com' })
  })

  it('blocks a domain and all of its subdomains', () => {
    const current = snapshot(settings([rule()]), runtime(), Date.now())

    expect(decisionForUrl('https://old.reddit.com/r/typescript', current).mode).toBe('hard')
    expect(decisionForUrl('https://notreddit.com', current).mode).toBe('allow')
  })

  it('activates Deep Work rules only while the explicit mode is running', () => {
    const deepWorkRule = rule({ conditions: [{ type: 'mode', mode: 'deep-work' }] })
    const now = Date.now()

    expect(
      decisionForUrl('https://reddit.com', snapshot(settings([deepWorkRule]), runtime(), now)).mode,
    ).toBe('allow')
    expect(
      decisionForUrl(
        'https://reddit.com',
        snapshot(settings([deepWorkRule]), runtime({ deepWorkEndsAt: now + 60_000 }), now),
      ).mode,
    ).toBe('hard')
  })

  it('uses the shared schedule condition for scheduled blocking', () => {
    const mondayMorning = new Date(2026, 8, 28, 10, 0).getTime()
    const mondayEvening = new Date(2026, 8, 28, 18, 0).getTime()
    const scheduled = rule({
      conditions: [{ type: 'schedule', days: [1, 2, 3, 4, 5], start: '09:00', end: '17:00' }],
    })

    expect(
      decisionForUrl(
        'https://reddit.com',
        snapshot(settings([scheduled]), runtime(), mondayMorning),
      ).mode,
    ).toBe('hard')
    expect(
      decisionForUrl(
        'https://reddit.com',
        snapshot(settings([scheduled]), runtime(), mondayEvening),
      ).mode,
    ).toBe('allow')
  })

  it('temporarily allows every rule with the same target and expires automatically', () => {
    const now = Date.now()
    const normal = rule()
    const deepWork = rule({
      id: 'reddit-deep-work',
      conditions: [{ type: 'mode', mode: 'deep-work' }],
    })
    const override = {
      id: 'temporary-access',
      targetKey: targetKey(normal.target),
      expiresAt: now + 5 * 60_000,
    }
    const activeRuntime = runtime({ deepWorkEndsAt: now + 60_000, overrides: [override] })

    expect(
      decisionForUrl(
        'https://reddit.com',
        snapshot(settings([normal, deepWork]), activeRuntime, now),
      ).mode,
    ).toBe('allow')
    expect(
      decisionForUrl(
        'https://reddit.com',
        snapshot(settings([normal, deepWork]), activeRuntime, override.expiresAt),
      ).mode,
    ).toBe('hard')
  })

  it('reports rule activity and exact optional origins', () => {
    const now = Date.now()
    const configured = settings([rule()])
    const status = statusFor(configured, runtime(), now, null)

    expect(status.rules).toEqual([
      { ruleId: 'reddit', active: true, temporarilyAllowedUntil: null },
    ])
    expect(originsFor(configured)).toEqual([
      'http://*.reddit.com./*',
      'http://*.reddit.com/*',
      'https://*.reddit.com./*',
      'https://*.reddit.com/*',
    ])
  })

  it('reports each rule independently when targets overlap', () => {
    const configured = settings([rule(), rule({ id: 'disabled', enabled: false })])

    expect(statusFor(configured, runtime(), Date.now(), null).rules).toEqual([
      { ruleId: 'reddit', active: true, temporarilyAllowedUntil: null },
      { ruleId: 'disabled', active: false, temporarilyAllowedUntil: null },
    ])
  })
})
