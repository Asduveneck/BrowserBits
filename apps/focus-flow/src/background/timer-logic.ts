// src/timer-logic.ts
// Pure state-transition functions for the Pomodoro timer.
// Kept separate from background.ts so they can be unit-tested without Chrome globals.
import type { TimerState } from '../types'

/**
 * Apply one timer tick (one second). Returns new state and whether the
 * session just ended (remaining crossed zero).
 */
export function applyTick(state: TimerState): { next: TimerState; sessionEnded: boolean } {
  if (!state.running) return { next: state, sessionEnded: false }
  const next = { ...state, remaining: state.remaining - 1 }
  return { next, sessionEnded: next.remaining === 0 }
}

/**
 * Apply session-end logic to produce the next state.
 *
 * Rules:
 * - Break sessions always stop regardless of completionBehavior.
 * - Work sessions follow completionBehavior:
 *   - 'stop'     → running=false, queues the correct break (short or long) paused
 *   - 'add-five' → remaining += 300, keep running, sessionsCompleted++
 *   - 'overtime' → keep running (remaining goes negative on next ticks), sessionsCompleted++
 *                  The correct break is queued when the user hits reset (handled in background.ts)
 *
 * The caller is responsible for notifications; this function only mutates state.
 */
export function applySessionEnd(state: TimerState): TimerState {
  if (state.mode !== 'work') {
    // Queue a fresh focus session, but never start it automatically.
    return {
      ...state,
      running: false,
      mode: 'work',
      total: state.workDuration,
      remaining: state.workDuration,
    }
  }

  const sessionsCompleted = state.sessionsCompleted + 1

  switch (state.completionBehavior) {
    case 'add-five':
      return { ...state, sessionsCompleted, remaining: 5 * 60 }
    case 'overtime':
      // Keep running; remaining will continue decreasing below 0 on subsequent ticks.
      // Break queuing happens in the RESET handler when remaining <= 0.
      return { ...state, sessionsCompleted }
    case 'stop':
    default: {
      // Queue the correct break, paused — user starts it when ready.
      const isLong = state.longBreakEnabled && sessionsCompleted % state.longBreakAfter === 0
      const breakMode = isLong ? ('long_break' as const) : ('short_break' as const)
      const breakDuration = isLong ? state.longBreakDuration : state.shortBreakDuration
      return {
        ...state,
        sessionsCompleted,
        running: false,
        mode: breakMode,
        total: breakDuration,
        remaining: breakDuration,
      }
    }
  }
}
