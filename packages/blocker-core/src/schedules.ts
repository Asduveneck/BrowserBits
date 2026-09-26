import { conditionMatches, scheduleMatches, visitCondition } from './conditions'
import { validateContext } from './validation'
import type { Condition, EvaluationContext, Grant, NextWakeup, Policy, Schedule } from './types'

const MINUTE = 60_000
export const SEARCH_WINDOW_MS = 8 * 24 * 60 * MINUTE

export function collectSchedules(condition: Condition): readonly Schedule[] {
  const schedules: Schedule[] = []
  visitCondition(condition, (node) => {
    if ('schedule' in node) schedules.push(node.schedule)
  })
  return schedules
}

/** Find a false instant even if enforcement subsequently resumes before `until`. */
export function firstEnforcementEnd(
  condition: Condition,
  context: EvaluationContext,
  until = context.now + SEARCH_WINDOW_MS,
): number | null {
  if (!conditionMatches(condition, context)) return context.now
  if (collectSchedules(condition).length === 0) return null
  const end = Math.min(until, 8.64e15)
  for (let now = (Math.floor(context.now / MINUTE) + 1) * MINUTE; now <= end; now += MINUTE) {
    if (!conditionMatches(condition, { ...context, now })) return now
  }
  return null
}

/** Conservative leaf boundaries are intentional, even beneath a masking all/any. */
export function nextTransition(
  policy: Policy,
  context: EvaluationContext,
  grants: readonly Grant[] = [],
): NextWakeup | null {
  validateContext(context, policy.signals)
  const schedules = policy.lists.flatMap((list) => collectSchedules(list.enforceWhen))
  const expiries = grants
    .filter((grant) => Number.isFinite(grant.expiresAt) && grant.expiresAt > context.now)
    .map((grant) => grant.expiresAt)
  const expiry = expiries.length ? Math.min(...expiries) : Infinity
  if (!schedules.length) return Number.isFinite(expiry) ? { at: expiry, kind: 'transition' } : null
  const initial = schedules.map((schedule) => scheduleMatches(schedule, context.now))
  const horizon = Math.min(context.now + SEARCH_WINDOW_MS, 8.64e15)
  for (
    let at = (Math.floor(context.now / MINUTE) + 1) * MINUTE;
    at <= Math.min(horizon, expiry);
    at += MINUTE
  ) {
    if (schedules.some((schedule, i) => scheduleMatches(schedule, at) !== initial[i])) {
      return { at, kind: 'transition' }
    }
  }
  if (expiry <= horizon) return { at: expiry, kind: 'transition' }
  return horizon > context.now ? { at: horizon, kind: 'recheck' } : null
}
