import type { Condition, EvaluationContext, Schedule } from './types'

export function visitCondition(condition: Condition, visit: (node: Condition) => void): void {
  visit(condition)
  if ('all' in condition) condition.all.forEach((child) => visitCondition(child, visit))
  if ('any' in condition) condition.any.forEach((child) => visitCondition(child, visit))
  if ('not' in condition) visitCondition(condition.not, visit)
}

export function scheduleMatches(schedule: Schedule, now: number): boolean {
  const local = new Date(now)
  const minute = local.getHours() * 60 + local.getMinutes()
  const toMinute = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3))
  const start = toMinute(schedule.start)
  const end = toMinute(schedule.end)
  const day = local.getDay()
  if (start < end) return schedule.days.includes(day) && minute >= start && minute < end
  return (
    (schedule.days.includes(day) && minute >= start) ||
    (schedule.days.includes((day + 6) % 7) && minute < end)
  )
}

/** Internal evaluator for already validated conditions and context. */
export function conditionMatches(condition: Condition, context: EvaluationContext): boolean {
  if ('always' in condition) return true
  if ('never' in condition) return false
  if ('signal' in condition) return condition.in.includes(context.signals[condition.signal])
  if ('schedule' in condition) return scheduleMatches(condition.schedule, context.now)
  if ('all' in condition) return condition.all.every((child) => conditionMatches(child, context))
  if ('any' in condition) return condition.any.some((child) => conditionMatches(child, context))
  return !conditionMatches(condition.not, context)
}

/** Conditions should come from parsePolicy; even short-circuited signals must exist. */
export function isEnforced(condition: Condition, context: EvaluationContext): boolean {
  if (!Number.isFinite(context.now) || Math.abs(context.now) > 8.64e15) {
    throw new Error('context.now: expected a valid Unix millisecond timestamp')
  }
  visitCondition(condition, (node) => {
    if (
      'signal' in node &&
      (!Object.hasOwn(context.signals, node.signal) ||
        typeof context.signals[node.signal] !== 'string')
    ) {
      throw new Error(`context.signals.${node.signal}: missing signal value`)
    }
  })
  return conditionMatches(condition, context)
}
