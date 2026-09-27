import { matchesException, normalizeException } from './blockingExceptions'
import { evaluate, matchesPattern, parsePattern, parsePolicy } from '@browserbits/blocker-core'
import type {
  BlockList,
  Condition,
  EvaluationContext,
  Grant,
  Policy,
} from '@browserbits/blocker-core'
import type { TimerState } from '../types'

export type BlockingMode = 'soft' | 'hard'
export type AccessRule = 'never' | 'breaks' | 'time' | 'breaks-or-time'
export interface BlockingListSettings {
  patterns: string[]
  exceptions: string[]
  access: AccessRule
  unlockTime: string
  requireSessions: boolean
  sessions: number
}
export interface BlockingSettings {
  version: 1
  enabled: boolean
  bypassMinutes: number
  soft: BlockingListSettings
  hard: BlockingListSettings
}
export interface BlockingProgress {
  date: string
  completed: number
  countedCurrentSession: boolean
}
export interface BlockingStatus {
  settings: BlockingSettings
  progress: BlockingProgress
  error: string | null
}
export interface BlockedStatus extends BlockingStatus {
  mode: 'allow' | BlockingMode
  list: BlockingMode | null
  gated: boolean
}
export type BlockingMessage =
  | { type: 'GET_BLOCKING_STATUS' }
  | { type: 'SET_BLOCKING_SETTINGS'; settings: BlockingSettings }
  | { type: 'RESET_BLOCKING_PROGRESS' }
  | { type: 'EVALUATE_BLOCKED_URL'; url: string }
  | { type: 'CONTINUE_BLOCKED_URL'; url: string }
export type BlockingResponse =
  { ok: true; status: BlockingStatus; blocked?: BlockedStatus } | { ok: false; error: string }

const defaultList = (): BlockingListSettings => ({
  patterns: [],
  exceptions: [],
  access: 'never',
  unlockTime: '18:00',
  requireSessions: false,
  sessions: 1,
})
export const DEFAULT_BLOCKING_SETTINGS: BlockingSettings = {
  version: 1,
  enabled: false,
  bypassMinutes: 5,
  soft: defaultList(),
  hard: defaultList(),
}
export const BLOCKING_MODES = ['soft', 'hard'] as const
export const BLOCKING_SIGNALS = {
  'timer.phase': ['focus', 'break', 'idle'],
  'gate.soft': ['met', 'unmet'],
  'gate.hard': ['met', 'unmet'],
} as const

export function parseBlockingSettings(input: unknown): BlockingSettings {
  if (!input || typeof input !== 'object') throw new Error('Invalid blocking settings')
  const value = input as BlockingSettings
  if (value.version !== 1 || typeof value.enabled !== 'boolean')
    throw new Error('Invalid blocking settings version or enabled flag')
  if (!Number.isInteger(value.bypassMinutes) || value.bypassMinutes < 1 || value.bypassMinutes > 60)
    throw new Error('Soft bypass must be 1–60 whole minutes')
  const list = (mode: BlockingMode): BlockingListSettings => {
    const item = value[mode]
    if (!item || !Array.isArray(item.patterns)) throw new Error(`${mode}: enter site patterns`)
    if (!['never', 'breaks', 'time', 'breaks-or-time'].includes(item.access))
      throw new Error(`${mode}: invalid access rule`)
    if (typeof item.unlockTime !== 'string' || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(item.unlockTime))
      throw new Error(`${mode}: enter a valid unlock time`)
    if (
      typeof item.requireSessions !== 'boolean' ||
      !Number.isSafeInteger(item.sessions) ||
      item.sessions < 1
    )
      throw new Error(`${mode}: session requirement must be a positive whole number`)
    const patterns = [
      ...new Set(
        item.patterns.map((pattern, index) => {
          try {
            if (typeof pattern !== 'string') throw new Error('Expected text')
            return parsePattern(pattern.trim()).normalized
          } catch (error) {
            throw new Error(`${mode} site ${index + 1}: ${String(error)}`)
          }
        }),
      ),
    ].sort()
    // Existing version-1 settings predate the exceptions field.
    const rawExceptions = item.exceptions === undefined ? [] : item.exceptions
    if (!Array.isArray(rawExceptions)) throw new Error(`${mode}: enter exception patterns`)
    const exceptions = [
      ...new Set(
        rawExceptions.map((pattern, index) => {
          try {
            if (typeof pattern !== 'string') throw new Error('Expected text')
            return normalizeException(pattern)
          } catch (error) {
            throw new Error(`${mode} exception ${index + 1}: ${String(error)}`)
          }
        }),
      ),
    ].sort()
    return {
      patterns,
      exceptions,
      access: item.access,
      unlockTime: item.unlockTime,
      requireSessions: item.requireSessions,
      sessions: item.sessions,
    }
  }
  return {
    version: 1,
    enabled: value.enabled,
    bypassMinutes: value.bypassMinutes,
    soft: list('soft'),
    hard: list('hard'),
  }
}

export function localDate(now: number): string {
  const date = new Date(now)
  return `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`
}
export function readProgress(input: unknown, now: number): BlockingProgress {
  const value = (input ?? {}) as Partial<BlockingProgress>
  return {
    date: localDate(now),
    completed:
      value.date === localDate(now) &&
      Number.isSafeInteger(value.completed) &&
      value.completed! >= 0
        ? value.completed!
        : 0,
    countedCurrentSession: value.countedCurrentSession === true,
  }
}
export function completeFocus(progress: BlockingProgress, now: number): BlockingProgress {
  const next = readProgress(progress, now)
  return {
    ...next,
    completed: next.completed + (next.countedCurrentSession ? 0 : 1),
    countedCurrentSession: true,
  }
}
export function nextMidnight(now: number): number {
  const date = new Date(now)
  date.setHours(24, 0, 0, 0)
  return date.getTime()
}
export function gateUnmet(
  settings: BlockingSettings,
  progress: BlockingProgress,
  mode: BlockingMode,
): boolean {
  return (
    settings.enabled &&
    settings[mode].requireSessions &&
    progress.completed < settings[mode].sessions
  )
}

function allowance(list: BlockingListSettings): Condition {
  const duringBreak: Condition = { signal: 'timer.phase', in: ['break'] }
  const afterTime: Condition =
    list.unlockTime === '00:00'
      ? { always: true }
      : {
          schedule: { days: [0, 1, 2, 3, 4, 5, 6], start: list.unlockTime, end: '00:00' },
        }
  switch (list.access) {
    case 'never':
      return { never: true }
    case 'breaks':
      return duringBreak
    case 'time':
      return afterTime
    case 'breaks-or-time':
      return { any: [duringBreak, afterTime] }
  }
}
export function blockingSnapshot(
  settings: BlockingSettings,
  progress: BlockingProgress,
  timer: Pick<TimerState, 'running' | 'mode'>,
  now: number,
): { policy: Policy; context: EvaluationContext } {
  const context: EvaluationContext = {
    now,
    signals: {
      'timer.phase': !timer.running ? 'idle' : timer.mode === 'work' ? 'focus' : 'break',
      'gate.soft': gateUnmet(settings, progress, 'soft') ? 'unmet' : 'met',
      'gate.hard': gateUnmet(settings, progress, 'hard') ? 'unmet' : 'met',
    },
  }
  const lists: BlockList[] = BLOCKING_MODES.map((mode) => {
    const gated = gateUnmet(settings, progress, mode)
    return {
      id: mode,
      mode: gated ? 'hard' : mode,
      patterns: settings[mode].patterns,
      exceptions: settings[mode].exceptions.map(normalizeException),
      enforceWhen: !settings.enabled
        ? { never: true }
        : gated
          ? { signal: `gate.${mode}`, in: ['unmet'] }
          : { all: [{ signal: `gate.${mode}`, in: ['met'] }, { not: allowance(settings[mode]) }] },
    }
  })
  return { policy: parsePolicy(lists, BLOCKING_SIGNALS), context }
}

/** Session prerequisites override ordinary specificity across lists. */
export function gatedLists(
  settings: BlockingSettings,
  progress: BlockingProgress,
  url: string,
): BlockingMode[] {
  return BLOCKING_MODES.filter(
    (mode) =>
      gateUnmet(settings, progress, mode) &&
      !settings[mode].exceptions.some((exception) => matchesException(url, exception)) &&
      settings[mode].patterns.some((pattern) => matchesPattern(url, parsePattern(pattern))),
  )
}
/** Remove only the lists whose own exceptions match; other lists still apply. */
export function policyForUrl(policy: Policy, url: string): Policy {
  return parsePolicy(
    policy.lists.filter(
      (list) => !list.exceptions.some((exception) => matchesException(url, exception)),
    ),
    BLOCKING_SIGNALS,
  )
}

export function blockingDecision(
  settings: BlockingSettings,
  progress: BlockingProgress,
  snapshot: ReturnType<typeof blockingSnapshot>,
  url: string,
  tabId: number,
  grants: readonly Grant[],
) {
  const gated = gatedLists(settings, progress, url)
  const policy = gated.length
    ? parsePolicy(
        snapshot.policy.lists.filter((list) => gated.includes(list.id as BlockingMode)),
        BLOCKING_SIGNALS,
      )
    : snapshot.policy
  return evaluate(
    url,
    policyForUrl(policy, url),
    { ...snapshot.context, tabId },
    gated.length ? [] : grants,
  )
}

export function blockingOrigins(settings: BlockingSettings): string[] {
  if (!settings.enabled) return []
  return [
    ...new Set(
      BLOCKING_MODES.flatMap((mode) =>
        settings[mode].patterns.flatMap((pattern) => {
          const { hostname } = parsePattern(pattern)
          // Chrome requires each requested pattern to fit a single manifest entry.
          // A wildcard scheme does not fit either separate HTTP/HTTPS declaration.
          // Include the DNS trailing-dot form accepted by the core matcher.
          return ['http', 'https'].flatMap((scheme) => [
            `${scheme}://*.${hostname}/*`,
            `${scheme}://*.${hostname}./*`,
          ])
        }),
      ),
    ),
  ].sort()
}
