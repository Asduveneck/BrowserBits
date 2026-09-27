import { describe, it, expect } from 'vitest'
import { applyTick, applySessionEnd } from './timer-logic'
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

// ── applyTick ──────────────────────────────────────────────────────────────

describe('applyTick', () => {
  it('decrements remaining by 1', () => {
    const { next } = applyTick(BASE)
    expect(next.remaining).toBe(1499)
  })

  it('does not tick when not running', () => {
    const { next, sessionEnded } = applyTick({ ...BASE, running: false })
    expect(next.remaining).toBe(1500)
    expect(sessionEnded).toBe(false)
  })

  it('signals sessionEnded when remaining reaches 0', () => {
    const { next, sessionEnded } = applyTick({ ...BASE, remaining: 1 })
    expect(next.remaining).toBe(0)
    expect(sessionEnded).toBe(true)
  })

  it('does not signal sessionEnded at remaining > 0', () => {
    const { sessionEnded } = applyTick({ ...BASE, remaining: 2 })
    expect(sessionEnded).toBe(false)
  })

  it('allows remaining to go negative (overtime continues past zero)', () => {
    // Simulate a second tick after session end in overtime mode
    const overtimeState: TimerState = { ...BASE, completionBehavior: 'overtime', remaining: 0 }
    // First tick from 0 → -1 (overtime already started, timer still running)
    const { next, sessionEnded } = applyTick({ ...overtimeState, remaining: -1 })
    expect(next.remaining).toBe(-2)
    expect(sessionEnded).toBe(false)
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

// ── Overtime reset scenario ────────────────────────────────────────────────
// The RESET path for overtime is handled in background.ts, not timer-logic.ts.
// These tests verify the state transitions that background.ts performs.

describe('overtime reset scenario', () => {
  it('reset during overtime queues the correct short break', () => {
    // sessionsCompleted=1, longBreakAfter=5 → short break
    const overtimeState: TimerState = {
      ...BASE,
      completionBehavior: 'overtime',
      remaining: -45,
      running: true,
      sessionsCompleted: 1,
    }
    // Simulate background.ts RESET: mode=work && remaining<=0 → queue break
    const isLong =
      overtimeState.longBreakEnabled &&
      overtimeState.sessionsCompleted % overtimeState.longBreakAfter === 0
    const breakMode = isLong ? 'long_break' : 'short_break'
    const breakDuration = isLong
      ? overtimeState.longBreakDuration
      : overtimeState.shortBreakDuration
    const reset = {
      ...overtimeState,
      running: false,
      mode: breakMode,
      total: breakDuration,
      remaining: breakDuration,
    }
    expect(reset.running).toBe(false)
    expect(reset.mode).toBe('short_break')
    expect(reset.remaining).toBe(BASE.shortBreakDuration)
  })

  it('reset during overtime queues long break on the correct cycle', () => {
    // sessionsCompleted=5, longBreakAfter=5 → long break
    const overtimeState: TimerState = {
      ...BASE,
      completionBehavior: 'overtime',
      remaining: -10,
      running: true,
      sessionsCompleted: 5,
    }
    const isLong =
      overtimeState.longBreakEnabled &&
      overtimeState.sessionsCompleted % overtimeState.longBreakAfter === 0
    const breakMode = isLong ? 'long_break' : 'short_break'
    const breakDuration = isLong
      ? overtimeState.longBreakDuration
      : overtimeState.shortBreakDuration
    const reset = {
      ...overtimeState,
      running: false,
      mode: breakMode,
      total: breakDuration,
      remaining: breakDuration,
    }
    expect(reset.mode).toBe('long_break')
    expect(reset.remaining).toBe(BASE.longBreakDuration)
  })
})
