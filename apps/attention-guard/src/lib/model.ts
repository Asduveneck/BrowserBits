import { evaluate, parsePattern, parsePolicy } from '@browserbits/blocker-core'
import type {
  BlockList,
  Condition as CoreCondition,
  Decision,
  EvaluationContext,
  Policy,
} from '@browserbits/blocker-core'

export interface DomainTarget {
  readonly type: 'domain'
  readonly domain: string
}

export interface UrlTarget {
  readonly type: 'url'
  readonly pattern: string
}

export type Target = DomainTarget | UrlTarget

export interface ScheduleCondition {
  readonly type: 'schedule'
  readonly days: readonly number[]
  readonly start: string
  readonly end: string
}

export interface ModeCondition {
  readonly type: 'mode'
  readonly mode: 'deep-work'
}

export type Condition = ScheduleCondition | ModeCondition
export type Action = { readonly type: 'block' }

export interface Rule {
  readonly id: string
  readonly target: Target
  readonly conditions: readonly Condition[]
  readonly action: Action
  readonly enabled: boolean
}

export interface Settings {
  readonly version: 1
  readonly enabled: boolean
  readonly rules: readonly Rule[]
}

export interface TemporaryOverride {
  readonly id: string
  readonly targetKey: string
  readonly expiresAt: number
}

export interface RuntimeState {
  readonly deepWorkEndsAt: number | null
  readonly overrides: readonly TemporaryOverride[]
}

export interface RuleStatus {
  readonly ruleId: string
  readonly active: boolean
  readonly temporarilyAllowedUntil: number | null
}

export interface Status {
  readonly settings: Settings
  readonly runtime: RuntimeState
  readonly rules: readonly RuleStatus[]
  readonly error: string | null
  readonly now: number
}

export type Message =
  | { readonly type: 'GET_STATUS' }
  | { readonly type: 'SAVE_SETTINGS'; readonly settings: Settings }
  | { readonly type: 'SET_ENABLED'; readonly enabled: boolean }
  | { readonly type: 'START_DEEP_WORK'; readonly durationMinutes: number }
  | { readonly type: 'STOP_DEEP_WORK' }
  | {
      readonly type: 'TEMPORARILY_ALLOW'
      readonly ruleId: string
      readonly durationMinutes: number
    }
  | { readonly type: 'INSPECT_BLOCKED_URL'; readonly url: string }
  | {
      readonly type: 'CONTINUE_BLOCKED_URL'
      readonly url: string
      readonly durationMinutes: number
    }

export type Response =
  | { readonly ok: true; readonly status: Status; readonly blockedRuleId?: string }
  | { readonly ok: false; readonly error: string }

export const DEFAULT_SETTINGS: Settings = { version: 1, enabled: true, rules: [] }
export const DEFAULT_RUNTIME: RuntimeState = { deepWorkEndsAt: null, overrides: [] }
export const SIGNALS = { 'mode.deep-work': ['active', 'inactive'] } as const

function object(input: unknown, message: string): Record<string, unknown> {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error(message)
  return input as Record<string, unknown>
}

function parseTarget(input: unknown, path: string): Target {
  const value = object(input, `${path}: enter a target`)
  if (value.type === 'domain') {
    if (typeof value.domain !== 'string') throw new Error(`${path}: enter a domain`)
    const parsed = parsePattern(value.domain.trim())
    if (parsed.pathPrefix) throw new Error(`${path}: domain rules cannot include a path`)
    return { type: 'domain', domain: parsed.hostname }
  }
  if (value.type === 'url') {
    if (typeof value.pattern !== 'string') throw new Error(`${path}: enter a URL pattern`)
    return { type: 'url', pattern: parsePattern(value.pattern.trim()).normalized }
  }
  throw new Error(`${path}: unsupported target type`)
}

function parseCondition(input: unknown, path: string): Condition {
  const value = object(input, `${path}: enter a condition`)
  if (value.type === 'mode' && value.mode === 'deep-work') {
    return { type: 'mode', mode: 'deep-work' }
  }
  if (value.type === 'schedule') {
    const candidate = {
      days: value.days,
      start: value.start,
      end: value.end,
    }
    parsePolicy(
      [
        {
          id: 'schedule-check',
          mode: 'hard',
          patterns: ['example.com'],
          exceptions: [],
          enforceWhen: { schedule: candidate },
        },
      ],
      SIGNALS,
    )
    return {
      type: 'schedule',
      days: [...(candidate.days as number[])],
      start: candidate.start as string,
      end: candidate.end as string,
    }
  }
  throw new Error(`${path}: unsupported condition type`)
}

export function parseSettings(input: unknown): Settings {
  const value = object(input, 'Invalid Attention Guard settings')
  if (value.version !== 1 || typeof value.enabled !== 'boolean' || !Array.isArray(value.rules)) {
    throw new Error('Invalid Attention Guard settings version, enabled flag, or rules')
  }
  const ids = new Set<string>()
  const rules = value.rules.map((entry, index): Rule => {
    const rule = object(entry, `Rule ${index + 1}: expected an object`)
    if (typeof rule.id !== 'string' || !rule.id.trim())
      throw new Error(`Rule ${index + 1}: invalid ID`)
    if (ids.has(rule.id)) throw new Error(`Rule ${index + 1}: duplicate ID`)
    ids.add(rule.id)
    if (!Array.isArray(rule.conditions)) throw new Error(`Rule ${index + 1}: enter conditions`)
    if (
      rule.action === null ||
      typeof rule.action !== 'object' ||
      (rule.action as Action).type !== 'block'
    ) {
      throw new Error(`Rule ${index + 1}: Phase 1 only supports blocking`)
    }
    if (typeof rule.enabled !== 'boolean')
      throw new Error(`Rule ${index + 1}: invalid enabled flag`)
    return {
      id: rule.id,
      target: parseTarget(rule.target, `Rule ${index + 1}`),
      conditions: rule.conditions.map((condition, conditionIndex) =>
        parseCondition(condition, `Rule ${index + 1} condition ${conditionIndex + 1}`),
      ),
      action: { type: 'block' },
      enabled: rule.enabled,
    }
  })
  return { version: 1, enabled: value.enabled, rules }
}

export function parseRuntime(input: unknown, now: number): RuntimeState {
  if (!input || typeof input !== 'object') return DEFAULT_RUNTIME
  const value = input as Partial<RuntimeState>
  const deepWorkEndsAt =
    typeof value.deepWorkEndsAt === 'number' && value.deepWorkEndsAt > now
      ? value.deepWorkEndsAt
      : null
  const overrides = Array.isArray(value.overrides)
    ? value.overrides.filter((entry): entry is TemporaryOverride =>
        Boolean(
          entry &&
          typeof entry.id === 'string' &&
          typeof entry.targetKey === 'string' &&
          typeof entry.expiresAt === 'number' &&
          entry.expiresAt > now,
        ),
      )
    : []
  return { deepWorkEndsAt, overrides }
}

export function targetPattern(target: Target): string {
  return target.type === 'domain' ? target.domain : target.pattern
}

export function targetKey(target: Target): string {
  return `${target.type}:${targetPattern(target)}`
}

function coreCondition(conditions: readonly Condition[]): CoreCondition {
  const mapped: CoreCondition[] = conditions.map((condition) =>
    condition.type === 'schedule'
      ? {
          schedule: {
            days: condition.days,
            start: condition.start,
            end: condition.end,
          },
        }
      : { signal: 'mode.deep-work', in: ['active'] },
  )
  if (mapped.length === 0) return { always: true }
  if (mapped.length === 1) return mapped[0]
  return { all: mapped }
}

export interface Snapshot {
  readonly policy: Policy
  readonly context: EvaluationContext
  readonly runtime: RuntimeState
}

export function snapshot(settings: Settings, runtimeInput: RuntimeState, now: number): Snapshot {
  const runtime = parseRuntime(runtimeInput, now)
  const overridden = new Set(runtime.overrides.map((entry) => entry.targetKey))
  const lists: BlockList[] = settings.rules.map((rule) => ({
    id: rule.id,
    mode: 'hard',
    patterns: [targetPattern(rule.target)],
    exceptions: [],
    enforceWhen:
      settings.enabled && rule.enabled && !overridden.has(targetKey(rule.target))
        ? coreCondition(rule.conditions)
        : { never: true },
  }))
  const context: EvaluationContext = {
    now,
    signals: {
      'mode.deep-work': runtime.deepWorkEndsAt === null ? 'inactive' : 'active',
    },
  }
  return { policy: parsePolicy(lists, SIGNALS), context, runtime }
}

export function decisionForUrl(url: string, current: Snapshot): Decision {
  return evaluate(url, current.policy, current.context)
}

export function statusFor(
  settings: Settings,
  runtime: RuntimeState,
  now: number,
  error: string | null,
): Status {
  const current = snapshot(settings, runtime, now)
  return {
    settings,
    runtime: current.runtime,
    rules: settings.rules.map((rule) => {
      const isolated = snapshot({ ...settings, rules: [rule] }, current.runtime, now)
      return {
        ruleId: rule.id,
        active: decisionForUrl(`https://${targetPattern(rule.target)}`, isolated).mode === 'hard',
        temporarilyAllowedUntil:
          current.runtime.overrides.find((entry) => entry.targetKey === targetKey(rule.target))
            ?.expiresAt ?? null,
      }
    }),
    error,
    now,
  }
}

export function originsFor(settings: Settings): string[] {
  return [
    ...new Set(
      settings.rules.flatMap((rule) => {
        const hostname = parsePattern(targetPattern(rule.target)).hostname
        return ['http', 'https'].flatMap((scheme) => [
          `${scheme}://*.${hostname}/*`,
          `${scheme}://*.${hostname}./*`,
        ])
      }),
    ),
  ].sort()
}
