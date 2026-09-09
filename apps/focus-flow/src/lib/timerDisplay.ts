// src/lib/timerDisplay.ts
import type { TimerMode, NotificationSetting, CompletionBehavior } from '../types'

export const MODE_COLOR: Record<TimerMode, string> = {
  work: '#e05252',
  short_break: '#52b788',
  long_break: '#4895ef',
}

export const MODE_LABEL: Record<TimerMode, string> = {
  work: 'FOCUS',
  short_break: 'SHORT BREAK',
  long_break: 'LONG BREAK',
}

export const NOTIFICATION_LABELS: Record<NotificationSetting, string> = {
  off: 'Off',
  quiet: 'Quiet',
  sound: 'Sound',
}

export const COMPLETION_LABELS: Record<CompletionBehavior, string> = {
  stop: 'Stop',
  'add-five': '+5 min',
  overtime: 'Overtime',
}
