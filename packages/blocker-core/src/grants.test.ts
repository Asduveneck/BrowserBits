import { describe, expect, it } from 'vitest'
import { createGrant, evaluate, parsePolicy, reconcileGrants } from './index'
import { context, list } from './test-helpers'

const signals = { phase: ['focus', 'break'], unrelated: ['on', 'off'] }
const current = { ...context, tabId: 42, signals: { phase: 'focus', unrelated: 'on' } }
const soft = list({ mode: 'soft', enforceWhen: { signal: 'phase', in: ['focus', 'break'] } })
const policy = parsePolicy([soft], signals)
const url = 'https://example.com/news'
const makeGrant = () => createGrant({ id: 'g1', url, policy, context: current, durationMs: 60_000 })

describe('grants', () => {
  it('grants the matched pattern only in the originating tab', () => {
    const grant = makeGrant()
    expect(evaluate('https://sub.example.com/other', policy, current, [grant])).toMatchObject({
      mode: 'allow',
      reason: 'grant',
      grantId: 'g1',
    })
    expect(evaluate(url, policy, { ...current, tabId: 43 }, [grant]).mode).toBe('soft')
    expect(evaluate(url, policy, { ...current, tabId: undefined }, [grant]).mode).toBe('soft')
  })
  it('expires at the exact timestamp and rejects use before issuance', () => {
    const grant = makeGrant()
    expect(evaluate(url, policy, { ...current, now: grant.expiresAt - 1 }, [grant]).mode).toBe(
      'allow',
    )
    expect(evaluate(url, policy, { ...current, now: grant.expiresAt }, [grant]).mode).toBe('soft')
    expect(evaluate(url, policy, { ...current, now: grant.issuedAt - 1 }, [grant]).mode).toBe(
      'soft',
    )
  })
  it('cannot override hard, more-specific soft, or a different equal-precedence winner', () => {
    const grant = makeGrant()
    for (const added of [
      list({ id: 'hard' }),
      list({ id: 'soft', mode: 'soft', patterns: ['example.com/news'] }),
      list({ id: 'aaa', mode: 'soft' }),
    ]) {
      const updated = parsePolicy([soft, added], signals)
      expect(evaluate(url, updated, current, [grant]).mode).toBe(added.mode)
    }
  })
  it('revokes on list edits, deletions, or changes to referenced signal values', () => {
    const grant = makeGrant()
    for (const next of [
      {
        policy: parsePolicy([{ ...soft, exceptions: ['example.com/other'] }], signals),
        context: current,
      },
      { policy: parsePolicy([], signals), context: current },
      { policy, context: { ...current, signals: { ...current.signals, phase: 'break' } } },
    ]) {
      expect(
        reconcileGrants({ grants: [grant], previous: { policy, context: current }, next }),
      ).toEqual([])
    }
  })
  it('preserves grants on unrelated changes and never resurrects a removed grant', () => {
    const grant = makeGrant()
    const previous = { policy, context: current }
    const next = {
      policy: parsePolicy([soft, list({ id: 'other', patterns: ['other.com'] })], signals),
      context: { ...current, signals: { ...current.signals, unrelated: 'off' } },
    }
    expect(reconcileGrants({ grants: [grant], previous, next })).toEqual([grant])
    const changed = {
      policy,
      context: { ...current, signals: { ...current.signals, phase: 'break' } },
    }
    const dropped = reconcileGrants({ grants: [grant], previous, next: changed })
    expect(reconcileGrants({ grants: dropped, previous: changed, next: previous })).toEqual([])
  })
  it('revokes when the clock goes backwards', () => {
    expect(
      reconcileGrants({
        grants: [makeGrant()],
        previous: { policy, context: { ...current, now: current.now + 100 } },
        next: { policy, context: current },
      }),
    ).toEqual([])
  })
  it.each([0, -1, NaN, Infinity])('rejects duration %s', (durationMs) => {
    expect(() => createGrant({ id: 'g', url, policy, context: current, durationMs })).toThrow(
      'durationMs',
    )
  })
  it('requires a soft decision, ID, and tab', () => {
    expect(() =>
      createGrant({
        id: 'g',
        url,
        policy: parsePolicy([list()], signals),
        context: current,
        durationMs: 1,
      }),
    ).toThrow('soft')
    expect(() => createGrant({ id: '', url, policy, context: current, durationMs: 1 })).toThrow(
      'id',
    )
    expect(() =>
      createGrant({
        id: 'g',
        url,
        policy,
        context: { ...current, tabId: undefined },
        durationMs: 1,
      }),
    ).toThrow('tabId')
  })
})
