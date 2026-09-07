// src/types/index.ts

export type TimerMode = 'work' | 'short_break' | 'long_break'

export interface TimerState {
  running: boolean
  mode: TimerMode
  remaining: number // seconds
  total: number // seconds
  sessionsCompleted: number
  workDuration: number // seconds
  longBreakDuration: number // seconds
  shortBreakDuration: number // seconds
  longBreakAfter: number
  longBreakEnabled: boolean
  customDurations: number[] // minutes
}

export interface Task {
  id: string
  text: string
  depth: number
  checked: boolean
}

export type BgMessage =
  | { type: 'GET_STATE' }
  | { type: 'START' }
  | { type: 'PAUSE' }
  | { type: 'RESET' }
  | { type: 'SKIP' }
  | { type: 'SET_TIMER'; payload: Partial<TimerState> }
  | { type: 'OPEN_WINDOW' }
  | { type: 'GET_WINDOW_ID' }

export type BgResponse = { state: TimerState } | { windowId: number | null }

export type BgPush =
  { type: 'TICK'; state: TimerState } | { type: 'SESSION_CHANGE'; state: TimerState }
