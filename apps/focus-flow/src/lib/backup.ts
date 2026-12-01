import { DEFAULT_TIMER_STATE } from '../background/timer-logic'
import { DEFAULT_BLOCKING_SETTINGS, parseBlockingSettings, readProgress } from './blocking'
import { DEFAULT_HEALTHY_BREAK_SETTINGS } from './healthyBreaks'

export const BACKUP_DEFAULTS = {
  tasks: [],
  parkingItems: [],
  workSessions: [],
  delegationSessions: [],
  pinnedTaskId: null,
  reviewState: null,
  timerState: DEFAULT_TIMER_STATE,
  blockingSettings: DEFAULT_BLOCKING_SETTINGS,
  blockingProgress: readProgress(undefined, Date.now()),
  healthyBreakSettings: DEFAULT_HEALTHY_BREAK_SETTINGS,
  parkingShortcutEnabled: false,
  pinAdvanceBehavior: 'ask',
  minimizeTimerInFocus: false,
  themePreference: 'system',
}
export const BACKUP_KEYS = Object.keys(BACKUP_DEFAULTS)
export interface Backup {
  format: 'focus-flow-backup'
  version: 1
  schemaVersion: number
  exportedAt: string
  data: Record<string, unknown>
}
function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value))
    throw new Error('Invalid backup object')
  return value as Record<string, unknown>
}
function check(valid: boolean) {
  if (!valid) throw new Error('Backup contains invalid or incomplete data')
}
const text = (v: unknown): v is string => typeof v === 'string'
const number = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const strings = (v: unknown) => Array.isArray(v) && v.every(text)
function rows(value: unknown, validate: (row: Record<string, unknown>) => void) {
  check(Array.isArray(value))
  const ids = new Set<string>()
  for (const item of value as unknown[]) {
    const row = object(item)
    check(text(row.id) && row.id.length > 0 && !ids.has(row.id))
    ids.add(row.id as string)
    validate(row)
  }
}
export function parseBackup(input: unknown, schemaVersion: number): Backup {
  const file = object(input)
  check(file.format === 'focus-flow-backup')
  if (file.version !== 1 || file.schemaVersion !== schemaVersion)
    throw new Error('Unsupported backup version. Use a compatible version of Focus Flow.')
  check(text(file.exportedAt) && Number.isFinite(Date.parse(file.exportedAt)))
  const d = object(file.data)
  check(BACKUP_KEYS.every((key) => Object.hasOwn(d, key)))
  rows(d.tasks, (t) => {
    check(
      text(t.text) &&
        typeof t.checked === 'boolean' &&
        Number.isInteger(t.depth) &&
        (t.depth as number) >= 0,
    )
    if (t.delegation !== undefined) {
      const delegation = object(t.delegation)
      check(
        delegation.status === 'delegated' &&
          text(delegation.assignee) &&
          number(delegation.startedAt) &&
          !t.checked,
      )
    }
  })
  const tasks = d.tasks as { id: string; depth: number }[]
  tasks.forEach((t, i) => check(t.depth <= (i ? tasks[i - 1].depth + 1 : 0)))
  rows(d.parkingItems, (t) => check(text(t.text)))
  for (const key of ['workSessions', 'delegationSessions'])
    rows(d[key], (s) => {
      check(
        text(s.taskId) &&
          text(s.taskLabel) &&
          strings(s.taskPath) &&
          strings(s.ancestorTaskIds) &&
          number(s.startedAt) &&
          number(s.endedAt) &&
          s.endedAt >= s.startedAt,
      )
      check(
        key === 'workSessions' ? ['work', 'review'].includes(s.kind as string) : text(s.assignee),
      )
    })
  check(d.pinnedTaskId === null || tasks.some((t) => t.id === d.pinnedTaskId))
  if (d.reviewState !== null) {
    const r = object(d.reviewState)
    check(
      tasks.some((t) => t.id === r.taskId) &&
        (r.returnTaskId === null || tasks.some((t) => t.id === r.returnTaskId)),
    )
  }
  const timer = object(d.timerState)
  for (const [key, defaultValue] of Object.entries(DEFAULT_TIMER_STATE)) {
    check(
      Array.isArray(defaultValue)
        ? Array.isArray(timer[key]) && (timer[key] as unknown[]).every((v) => number(v) && v > 0)
        : typeof timer[key] === typeof defaultValue,
    )
    if (typeof defaultValue === 'number')
      check(number(timer[key]) && (key === 'remaining' || (timer[key] as number) >= 0))
  }
  for (const key of [
    'total',
    'workDuration',
    'shortBreakDuration',
    'longBreakDuration',
    'longBreakAfter',
  ])
    check((timer[key] as number) > 0)
  check(
    ['work', 'short_break', 'long_break'].includes(timer.mode as string) &&
      ['off', 'quiet', 'sound'].includes(timer.notificationSetting as string) &&
      ['stop', 'add-five', 'overtime'].includes(timer.completionBehavior as string),
  )
  parseBlockingSettings(d.blockingSettings)
  const progress = object(d.blockingProgress)
  check(
    text(progress.date) &&
      Number.isSafeInteger(progress.completed) &&
      (progress.completed as number) >= 0 &&
      typeof progress.countedCurrentSession === 'boolean',
  )
  const healthy = object(d.healthyBreakSettings)
  check(
    typeof healthy.enabled === 'boolean' &&
      typeof healthy.openBreakTab === 'boolean' &&
      ['quiet', 'normal', 'loud'].includes(healthy.notificationLevel as string),
  )
  rows(healthy.suggestions, (s) =>
    check(text(s.label) && typeof s.enabled === 'boolean' && typeof s.builtIn === 'boolean'),
  )
  check(
    ['ask', 'auto-advance'].includes(d.pinAdvanceBehavior as string) &&
      typeof d.parkingShortcutEnabled === 'boolean' &&
      typeof d.minimizeTimerInFocus === 'boolean' &&
      ['system', 'light', 'dark'].includes(d.themePreference as string),
  )
  return {
    format: 'focus-flow-backup',
    version: 1,
    schemaVersion,
    exportedAt: file.exportedAt as string,
    data: Object.fromEntries(BACKUP_KEYS.map((key) => [key, d[key]])),
  }
}
