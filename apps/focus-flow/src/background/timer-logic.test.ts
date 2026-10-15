import { describe, it, expect } from 'vitest'
import { applyElapsed, applyReset, applySessionEnd, applySkip } from './timer-logic'
import type { TimerState } from '../types'

const BASE: TimerState = {
  running: true,
  mode: 'work',
  remaining: 1500,
  total: 1500,
  sessionsCompleted: 0,
  workDuration: 1500,
  longBreakDuration: 900,
  shortBreakDuration: 300,
  longBreakAfter: 5,
  longBreakEnabled: true,
  customDurations: [],
  notificationSetting: 'quiet',
  completionBehavior: 'stop',
}

// ── applyElapsed ───────────────────────────────────────────────────────────

describe('applyElapsed', () => {
  const anchor = { at: 10_000, remaining: 1500 }

  it('counts down whole seconds of wall-clock time since the anchor', () => {
    const { next, endedAt } = applyElapsed(BASE, anchor, 10_000 + 90_500)
    expect(next.remaining).toBe(1410)
    expect(endedAt).toBeNull()
  })

  it('does not move a paused timer', () => {
    const paused = { ...BASE, running: false }
    expect(applyElapsed(paused, anchor, 99_999).next).toBe(paused)
  })

  it('stops at zero and reports the deadline when a session is crossed', () => {
    const { next, endedAt } = applyElapsed(BASE, anchor, 10_000 + 2_000_000)
    expect(next.remaining).toBe(0)
    expect(endedAt).toBe(10_000 + 1_500_000)
  })

  it('lets overtime go negative without ending again', () => {
    const overtime = { ...BASE, completionBehavior: 'overtime' as const, remaining: 0 }
    const { next, endedAt } = applyElapsed(overtime, { at: 0, remaining: 0 }, 45_000)
    expect(next.remaining).toBe(-45)
    expect(endedAt).toBeNull()
  })
})

// ── applySessionEnd — stop ─────────────────────────────────────────────────

describe('applySessionEnd — stop', () => {
  it('stops the timer', () => {
    const result = applySessionEnd({ ...BASE, remaining: 0, completionBehavior: 'stop' })
    expect(result.running).toBe(false)
  })

  it('increments sessionsCompleted', () => {
    const result = applySessionEnd({
      ...BASE,
      remaining: 0,
      sessionsCompleted: 2,
      completionBehavior: 'stop',
    })
    expect(result.sessionsCompleted).toBe(3)
  })

  it('queues short break when not a long-break cycle', () => {
    // sessionsCompleted goes 0→1, longBreakAfter=5 → short break
    const result = applySessionEnd({
      ...BASE,
      remaining: 0,
      sessionsCompleted: 0,
      completionBehavior: 'stop',
    })
    expect(result.mode).toBe('short_break')
    expect(result.total).toBe(BASE.shortBreakDuration)
    expect(result.remaining).toBe(BASE.shortBreakDuration)
  })

  it('queues long break on the long-break cycle', () => {
    // sessionsCompleted goes 4→5, longBreakAfter=5, enabled → long break
    const result = applySessionEnd({
      ...BASE,
      remaining: 0,
      sessionsCompleted: 4,
      longBreakEnabled: true,
      longBreakAfter: 5,
      completionBehavior: 'stop',
    })
    expect(result.mode).toBe('long_break')
    expect(result.total).toBe(BASE.longBreakDuration)
    expect(result.remaining).toBe(BASE.longBreakDuration)
  })

  it('queues short break when long break is disabled', () => {
    const result = applySessionEnd({
      ...BASE,
      remaining: 0,
      sessionsCompleted: 4,
      longBreakEnabled: false,
      completionBehavior: 'stop',
    })
    expect(result.mode).toBe('short_break')
  })
})

// ── applySessionEnd — add-five ─────────────────────────────────────────────

describe('applySessionEnd — add-five', () => {
  it('adds 5 minutes to remaining and keeps running', () => {
    const result = applySessionEnd({ ...BASE, remaining: 0, completionBehavior: 'add-five' })
    expect(result.remaining).toBe(300)
    expect(result.running).toBe(true)
  })

  it('increments sessionsCompleted', () => {
    const result = applySessionEnd({
      ...BASE,
      remaining: 0,
      sessionsCompleted: 1,
      completionBehavior: 'add-five',
    })
    expect(result.sessionsCompleted).toBe(2)
  })

  it('stays in work mode', () => {
    const result = applySessionEnd({ ...BASE, remaining: 0, completionBehavior: 'add-five' })
    expect(result.mode).toBe('work')
  })
})

// ── applySessionEnd — overtime ─────────────────────────────────────────────

describe('applySessionEnd — overtime', () => {
  it('keeps the timer running', () => {
    const result = applySessionEnd({ ...BASE, remaining: 0, completionBehavior: 'overtime' })
    expect(result.running).toBe(true)
  })

  it('increments sessionsCompleted', () => {
    const result = applySessionEnd({
      ...BASE,
      remaining: 0,
      sessionsCompleted: 0,
      completionBehavior: 'overtime',
    })
    expect(result.sessionsCompleted).toBe(1)
  })

  it('does not reset remaining (stays at 0 for next tick to go negative)', () => {
    const result = applySessionEnd({ ...BASE, remaining: 0, completionBehavior: 'overtime' })
    expect(result.remaining).toBe(0)
  })
})

// ── applySessionEnd — break sessions ──────────────────────────────────────

describe('applySessionEnd — break sessions queue paused focus', () => {
  it('stops when short break ends regardless of completionBehavior', () => {
    const breakState: TimerState = {
      ...BASE,
      mode: 'short_break',
      remaining: 0,
      total: 300,
      completionBehavior: 'overtime',
    }
    const result = applySessionEnd(breakState)
    expect(result.running).toBe(false)
    expect(result.mode).toBe('work')
    expect(result.remaining).toBe(BASE.workDuration)
  })

  it('stops when long break ends regardless of completionBehavior', () => {
    const breakState: TimerState = {
      ...BASE,
      mode: 'long_break',
      remaining: 0,
      total: 900,
      completionBehavior: 'add-five',
    }
    const result = applySessionEnd(breakState)
    expect(result.running).toBe(false)
    expect(result.mode).toBe('work')
  })

  it('does not increment sessionsCompleted for breaks', () => {
    const breakState: TimerState = {
      ...BASE,
      mode: 'short_break',
      remaining: 0,
      sessionsCompleted: 3,
    }
    const result = applySessionEnd(breakState)
    expect(result.sessionsCompleted).toBe(3)
  })
})

// ── applyReset / applySkip ─────────────────────────────────────────────────

describe('applyReset', () => {
  it('rewinds the current phase and stops', () => {
    const result = applyReset({ ...BASE, remaining: 600 })
    expect(result).toMatchObject({ running: false, mode: 'work', remaining: 1500 })
  })

  it('queues the earned short break when reset during overtime', () => {
    const result = applyReset({ ...BASE, remaining: -45, sessionsCompleted: 1 })
    expect(result).toMatchObject({ running: false, mode: 'short_break', remaining: 300 })
  })

  it('queues a long break on the long-break cycle', () => {
    const result = applyReset({ ...BASE, remaining: -10, sessionsCompleted: 5 })
    expect(result).toMatchObject({ mode: 'long_break', remaining: 900 })
  })
})

describe('applySkip', () => {
  it('counts a skipped focus session toward the long-break cycle', () => {
    const result = applySkip({ ...BASE, sessionsCompleted: 4 })
    expect(result).toMatchObject({
      running: false,
      sessionsCompleted: 5,
      mode: 'long_break',
      remaining: 900,
    })
  })

  it('skips a break to a paused focus session', () => {
    const result = applySkip({ ...BASE, mode: 'short_break', remaining: 100, total: 300 })
    expect(result).toMatchObject({ running: false, mode: 'work', total: 1500, remaining: 1500 })
  })
})
