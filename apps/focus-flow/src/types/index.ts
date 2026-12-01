import type { BlockingMessage } from '../lib/blocking'
// src/types/index.ts

export type TimerMode = 'work' | 'short_break' | 'long_break'

export type NotificationSetting = 'off' | 'quiet' | 'sound'
export type CompletionBehavior = 'stop' | 'add-five' | 'overtime'
export type PinAdvanceBehavior = 'ask' | 'auto-advance'
export type BreakNotificationLevel = 'quiet' | 'normal' | 'loud'

export interface BreakSuggestion {
  id: string
  label: string
  enabled: boolean
  builtIn: boolean
}

export interface HealthyBreakSettings {
  enabled: boolean
  openBreakTab: boolean
  notificationLevel: BreakNotificationLevel
  suggestions: BreakSuggestion[]
}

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

export type ActivityKind = 'work' | 'review'
export interface TaskDelegation {
  status: 'delegated'
  assignee: string
  startedAt: number
}
export interface ReviewState {
  taskId: string
  returnTaskId: string | null
}

export interface Task {
  id: string
  text: string
  depth: number
  delegation?: TaskDelegation
  checked: boolean
}

/** A closed span of time worked on one task — ends when paused, reset, the
 * pinned task changes, or a work session completes and stops. `taskLabel` is
 * a snapshot of the task's display name when the segment closed, so history
 * stays readable if the task is later renamed or deleted. */
export interface WorkSession {
  id: string
  taskId: string
  kind: ActivityKind
  taskPath: string[]
  ancestorTaskIds: string[]
  taskLabel: string
  startedAt: number // epoch ms
  endedAt: number // epoch ms
}

export interface DelegationSession extends Omit<WorkSession, 'kind'> {
  assignee: string
}
export interface ParkingItem {
  id: string
  text: string
}

export type ParkingAction =
  | { type: 'PARKING_ADD'; text: string }
  | { type: 'PARKING_EDIT'; id: string; text: string }
  | { type: 'PARKING_DELETE'; id: string }
  | { type: 'PARKING_PROMOTE'; id: string }

export type BgMessage =
  | { type: 'EXPORT_BACKUP' }
  | { type: 'RESTORE_BACKUP'; backup: unknown }
  | BlockingMessage
  | ParkingAction
  | { type: 'SET_TASKS'; tasks: Task[] }
  | { type: 'DELEGATE'; taskId: string; assignee: string }
  | { type: 'END_DELEGATION'; taskId: string; resume?: boolean }
  | { type: 'START_REVIEW'; taskId: string; startFocus?: boolean }
  | { type: 'END_REVIEW' }
  | { type: 'SET_PIN'; taskId: string | null }
  | { type: 'GET_STATE' }
  | { type: 'START' }
  | { type: 'PAUSE' }
  | { type: 'RESET' }
  | { type: 'SKIP' }
  | { type: 'SET_TIMER'; payload: Partial<TimerState> }
  | { type: 'GET_HEALTHY_BREAK_SETTINGS' }
  | { type: 'SET_HEALTHY_BREAK_SETTINGS'; payload: Partial<HealthyBreakSettings> }
  | { type: 'PLAY_BREAK_SOUND' }
  | { type: 'OPEN_WINDOW' }
  | { type: 'OPEN_BACKUP_WINDOW' }
  | { type: 'GET_WINDOW_ID' }
  | { type: 'CLEAR_ACTIVITY_HISTORY' }
  | { type: 'DELETE_WORK_SESSION'; id: string }
  | { type: 'UPDATE_WORK_SESSION'; session: WorkSession }
  | { type: 'DELETE_DELEGATION_SESSION'; id: string }
  | { type: 'UPDATE_DELEGATION_SESSION'; session: DelegationSession }

export type BgResponse =
  { state: TimerState } | { settings: HealthyBreakSettings } | { windowId: number | null }

export type BgPush =
  | { type: 'TICK'; state: TimerState }
  | { type: 'SESSION_CHANGE'; state: TimerState }
  | { type: 'SESSION_COMPLETE'; state: TimerState; completedMode: TimerMode }
