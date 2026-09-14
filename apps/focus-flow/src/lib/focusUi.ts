// src/lib/focusUi.ts
// Pure logic for the "minimize timer settings while in Focus" setting.
import type { TimerState } from '../types'

type RelevantTimerState = Pick<TimerState, 'running' | 'mode'>

export function isFocusSessionActive(state: RelevantTimerState): boolean {
  return state.running && state.mode === 'work'
}

export function shouldMinimizeFocusUI(
  minimizeInFocus: boolean,
  state: RelevantTimerState,
): boolean {
  return minimizeInFocus && isFocusSessionActive(state)
}
