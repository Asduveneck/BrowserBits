// Pure state-transition functions for the Pomodoro timer.
// Kept separate from the worker so they can be unit-tested without Chrome globals.
import type { TimerState } from '../types'

export const DEFAULT_TIMER_STATE: TimerState = {
  running: false,
  mode: 'work',
  remaining: 25 * 60,
  total: 25 * 60,
  sessionsCompleted: 0,
  workDuration: 25 * 60,
  longBreakDuration: 15 * 60,
  shortBreakDuration: 5 * 60,
  longBreakAfter: 5,
  longBreakEnabled: true,
  customDurations: [],
  notificationSetting: 'quiet',
  completionBehavior: 'stop',
}

/** Wall-clock reference for a running countdown: `remaining` seconds were left at `at` (epoch ms). */
export interface TimerAnchor {
  at: number
  remaining: number
}

/**
 * Move a running countdown to wall-clock time `now`. When the countdown
 * crosses zero, stop at zero and report when the session ended so the caller
 * can apply session-end effects and continue from there.
 */
export function applyElapsed(
  state: TimerState,
  anchor: TimerAnchor,
  now: number,
): { next: TimerState; endedAt: number | null } {
  if (!state.running) return { next: state, endedAt: null }
  const remaining = anchor.remaining - Math.floor((now - anchor.at) / 1000)
  if (state.remaining > 0 && remaining <= 0) {
    return { next: { ...state, remaining: 0 }, endedAt: anchor.at + anchor.remaining * 1000 }
  }
  return { next: { ...state, remaining }, endedAt: null }
}

/** Queue the break that follows `sessionsCompleted` focus sessions, paused. */
function queueBreak(state: TimerState, sessionsCompleted: number): TimerState {
  const isLong = state.longBreakEnabled && sessionsCompleted % state.longBreakAfter === 0
  const total = isLong ? state.longBreakDuration : state.shortBreakDuration
  return {
    ...state,
    sessionsCompleted,
    running: false,
    mode: isLong ? 'long_break' : 'short_break',
    total,
    remaining: total,
  }
}

/**
 * Apply session-end logic to produce the next state.
 *
 * Rules:
 * - Break sessions always stop regardless of completionBehavior.
 * - Work sessions follow completionBehavior:
 *   - 'stop'     → running=false, queues the correct break (short or long) paused
 *   - 'add-five' → remaining = 300, keep running, sessionsCompleted++
 *   - 'overtime' → keep running (remaining goes negative), sessionsCompleted++
 *                  The correct break is queued when the user resets (see applyReset)
 *
 * The caller is responsible for notifications; this function only computes state.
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
      return { ...state, sessionsCompleted }
    case 'stop':
    default:
      return queueBreak(state, sessionsCompleted)
  }
}

/** Stop and rewind the current phase; resetting overtime queues the break that was earned. */
export function applyReset(state: TimerState): TimerState {
  if (state.mode === 'work' && state.remaining <= 0) {
    return queueBreak(state, state.sessionsCompleted)
  }
  return { ...state, running: false, remaining: state.total }
}

/** Stop and jump to the next phase. Skipping focus counts toward the long-break cycle. */
export function applySkip(state: TimerState): TimerState {
  if (state.mode === 'work') return queueBreak(state, state.sessionsCompleted + 1)
  return {
    ...state,
    running: false,
    mode: 'work',
    total: state.workDuration,
    remaining: state.workDuration,
  }
}
