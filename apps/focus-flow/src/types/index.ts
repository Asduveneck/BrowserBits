// src/types/index.ts

export type TimerMode = 'work' | 'short_break' | 'long_break'

export type NotificationSetting = 'off' | 'quiet' | 'sound'
export type CompletionBehavior = 'stop' | 'add-five' | 'overtime'
export type PinAdvanceBehavior = 'ask' | 'auto-advance'

export interface TimerState {
  running: boolean
  mode: TimerMode
  remaining: number // seconds; negative when in overtime
  total: number // seconds
  sessionsCompleted: number
  workDuration: number // seconds
  longBreakDuration: number // seconds
  shortBreakDuration: number // seconds
  longBreakAfter: number
  longBreakEnabled: boolean
  customDurations: number[] // minutes
  notificationSetting: NotificationSetting
  completionBehavior: CompletionBehavior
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
  | { type: 'TICK'; state: TimerState }
  | { type: 'SESSION_CHANGE'; state: TimerState }
  | { type: 'SESSION_COMPLETE'; state: TimerState }
