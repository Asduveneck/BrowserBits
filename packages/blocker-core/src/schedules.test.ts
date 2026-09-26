import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import {
  createGrant,
  evaluate,
  isEnforced,
  nextTransition,
  parsePolicy,
  reconcileGrants,
} from './index'
import { context, list } from './test-helpers'
import type { Condition } from './types'

const inFixture = process.env.BLOCKER_TIMEZONE_FIXTURE === '1'
const weekdays: Condition = { schedule: { days: [1, 2, 3, 4, 5], start: '09:00', end: '17:00' } }
const overnight: Condition = { schedule: { days: [5], start: '22:00', end: '06:00' } }
const at = (iso: string) => ({ now: Date.parse(iso), signals: {} })

describe.skipIf(inFixture)('timezone subprocesses', () => {
  it.each(['UTC', 'America/Los_Angeles', 'Australia/Lord_Howe'])(
    'verifies schedules in isolated %s Node process',
    (timezone) => {
      const root = fileURLToPath(new URL('../../..', import.meta.url))
      const runner = fileURLToPath(
        new URL('../../../node_modules/vitest/vitest.mjs', import.meta.url),
      )
      execFileSync(
        process.execPath,
        [
          runner,
          'run',
          'packages/blocker-core/src/schedules.test.ts',
          '--pool=forks',
          '--maxWorkers=1',
          '--minWorkers=1',
          '-t',
          'timezone fixtures',
        ],
        {
          cwd: root,
          env: { ...process.env, TZ: timezone, BLOCKER_TIMEZONE_FIXTURE: '1' },
          timeout: 30_000,
          stdio: 'pipe',
        },
      )
    },
    40_000,
  )
})

describe.skipIf(!inFixture)('timezone fixtures', () => {
  it.each([
    [2026, 8, 25, 8, 59, false],
    [2026, 8, 25, 9, 0, true],
    [2026, 8, 25, 16, 59, true],
    [2026, 8, 25, 17, 0, false],
    [2026, 8, 26, 0, 1, false],
  ])('checks local weekday boundaries', (year, month, day, hour, minute, expected) => {
    expect(
      isEnforced(weekdays, { ...context, now: new Date(year, month, day, hour, minute).getTime() }),
    ).toBe(expected)
  })
  it.each([
    [25, 21, 59, false],
    [25, 22, 0, true],
    [26, 0, 1, true],
    [26, 5, 59, true],
    [26, 6, 0, false],
    [26, 22, 0, false],
  ])('assigns overnight ranges to their starting day', (day, hour, minute, expected) => {
    expect(
      isEnforced(overnight, { ...context, now: new Date(2026, 8, day, hour, minute).getTime() }),
    ).toBe(expected)
  })
  it('finds Friday end and next Monday start', () => {
    const policy = parsePolicy([list({ enforceWhen: weekdays })], {})
    const friday = new Date(2026, 8, 25, 16, 59, 59, 500).getTime()
    expect(nextTransition(policy, { ...context, now: friday })).toEqual({
      at: new Date(2026, 8, 25, 17).getTime(),
      kind: 'transition',
    })
    expect(
      nextTransition(policy, { ...context, now: new Date(2026, 8, 26, 0, 1).getTime() }),
    ).toEqual({ at: new Date(2026, 8, 28, 9).getTime(), kind: 'transition' })
  })
  it('clamps grants at enforcement end and rejects missed stop/start intervals', () => {
    const policy = parsePolicy([list({ mode: 'soft', enforceWhen: weekdays })], {})
    const current = { ...context, now: new Date(2026, 8, 25, 16, 59).getTime(), tabId: 1 }
    const grant = createGrant({
      id: 'g',
      policy,
      context: current,
      durationMs: 10 * 86_400_000,
      url: 'https://example.com',
    })
    expect(grant.expiresAt).toBe(new Date(2026, 8, 25, 17).getTime())
    const next = { ...current, now: new Date(2026, 8, 28, 10).getTime() }
    expect(
      reconcileGrants({
        grants: [grant],
        previous: { policy, context: current },
        next: { policy, context: next },
      }),
    ).toEqual([])
    // Even an erroneously overlong stored expiry cannot resurrect a stopped interval.
    expect(
      evaluate('https://example.com', policy, next, [{ ...grant, expiresAt: next.now + 60_000 }])
        .mode,
    ).toBe('soft')
  })

  describe.skipIf(process.env.TZ !== 'America/Los_Angeles')('US DST', () => {
    const spring: Condition = { schedule: { days: [0], start: '02:15', end: '03:15' } }
    it('enters a range when the clock jumps over its start', () => {
      const policy = parsePolicy([list({ enforceWhen: spring })], {})
      expect(isEnforced(spring, at('2026-03-08T09:59:59Z'))).toBe(false)
      expect(isEnforced(spring, at('2026-03-08T10:00:00Z'))).toBe(true)
      expect(nextTransition(policy, at('2026-03-08T09:59:59Z'))).toEqual({
        at: Date.parse('2026-03-08T10:00:00Z'),
        kind: 'transition',
      })
      expect(nextTransition(policy, at('2026-03-08T10:00:00Z'))?.at).toBe(
        Date.parse('2026-03-08T10:15:00Z'),
      )
    })
    it('never enters a fully skipped range', () => {
      const missing: Condition = { schedule: { days: [0], start: '02:10', end: '02:20' } }
      const policy = parsePolicy([list({ enforceWhen: missing })], {})
      expect(isEnforced(missing, at('2026-03-08T10:00:00Z'))).toBe(false)
      expect(nextTransition(policy, at('2026-03-08T09:59:00Z'))?.at).toBe(
        Date.parse('2026-03-15T09:10:00Z'),
      )
    })
    it('rechecks beyond eight days and revokes a missed later enforcement end', () => {
      const condition: Condition = {
        not: { schedule: { days: [0], start: '02:10', end: '02:20' } },
      }
      const policy = parsePolicy([list({ mode: 'soft', enforceWhen: condition })], {})
      const current = { ...at('2026-03-02T08:00:00Z'), tabId: 1 }
      // The next Sunday interval is skipped by DST; the first change is thirteen days away.
      expect(nextTransition(policy, current)).toEqual({
        at: current.now + 8 * 86_400_000,
        kind: 'recheck',
      })
      const grant = createGrant({
        id: 'long',
        policy,
        context: current,
        durationMs: 20 * 86_400_000,
        url: 'https://example.com',
      })
      expect(grant.expiresAt).toBe(current.now + 20 * 86_400_000)
      const beforeEnd = { ...at('2026-03-14T08:00:00Z'), tabId: 1 }
      expect(evaluate('https://example.com', policy, beforeEnd, [grant]).mode).toBe('allow')
      const next = { ...at('2026-03-15T09:30:00Z'), tabId: 1 }
      expect(isEnforced(condition, next)).toBe(true)
      expect(
        reconcileGrants({
          grants: [grant],
          previous: { policy, context: current },
          next: { policy, context: next },
        }),
      ).toEqual([])
      expect(evaluate('https://example.com', policy, next, [grant]).mode).toBe('soft')
    })
    it('leaves an interval when the clock rolls back across its start', () => {
      const condition: Condition = { schedule: { days: [0], start: '01:45', end: '02:15' } }
      const policy = parsePolicy([list({ enforceWhen: condition })], {})
      expect(isEnforced(condition, at('2026-11-01T08:50:00Z'))).toBe(true)
      expect(nextTransition(policy, at('2026-11-01T08:50:00Z'))?.at).toBe(
        Date.parse('2026-11-01T09:00:00Z'),
      )
      expect(isEnforced(condition, at('2026-11-01T09:00:00Z'))).toBe(false)
    })
    it('matches both repeated ranges and observes the gap between them', () => {
      const repeated: Condition = { schedule: { days: [0], start: '01:15', end: '01:45' } }
      const policy = parsePolicy([list({ enforceWhen: repeated })], {})
      for (const iso of ['2026-11-01T08:30:00Z', '2026-11-01T09:30:00Z'])
        expect(isEnforced(repeated, at(iso))).toBe(true)
      expect(isEnforced(repeated, at('2026-11-01T09:00:00Z'))).toBe(false)
      expect(nextTransition(policy, at('2026-11-01T08:50:00Z'))?.at).toBe(
        Date.parse('2026-11-01T09:15:00Z'),
      )
      const grant = createGrant({
        id: 'g',
        policy: parsePolicy([list({ mode: 'soft', enforceWhen: repeated })], {}),
        context: { ...at('2026-11-01T08:30:00Z'), tabId: 1 },
        durationMs: 7_200_000,
        url: 'https://example.com',
      })
      expect(grant.expiresAt).toBe(Date.parse('2026-11-01T08:45:00Z'))
    })
  })

  it.skipIf(process.env.TZ !== 'Australia/Lord_Howe')('handles a thirty-minute DST jump', () => {
    const range: Condition = { schedule: { days: [0], start: '02:10', end: '02:40' } }
    const policy = parsePolicy([list({ enforceWhen: range })], {})
    expect(nextTransition(policy, at('2026-10-03T15:29:59Z'))?.at).toBe(
      Date.parse('2026-10-03T15:30:00Z'),
    )
    expect(isEnforced(range, at('2026-10-03T15:30:00Z'))).toBe(true)
  })
})

describe.skipIf(inFixture)('wakeups', () => {
  it('returns null without schedules or grants', () => {
    expect(nextTransition(parsePolicy([list()], {}), context)).toBeNull()
  })
  it('includes grant expiry before a schedule boundary', () => {
    const policy = parsePolicy([list({ mode: 'soft' })], {})
    const grant = createGrant({
      id: 'g',
      policy,
      context: { ...context, tabId: 1 },
      durationMs: 100,
      url: 'https://example.com',
    })
    expect(nextTransition(policy, context, [grant])).toEqual({
      at: context.now + 100,
      kind: 'transition',
    })
    expect(nextTransition(policy, { ...context, now: grant.expiresAt }, [grant])).toBeNull()
  })
  it('includes leaf boundaries beneath a masking condition', () => {
    const policy = parsePolicy([list({ enforceWhen: { any: [{ always: true }, weekdays] } })], {})
    expect(nextTransition(policy, context)?.kind).toBe('transition')
  })
})
