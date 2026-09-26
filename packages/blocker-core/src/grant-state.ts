import { conditionMatches, visitCondition } from './conditions'
import { collectSchedules, firstEnforcementEnd } from './schedules'
import type { BlockList, EvaluationContext, Grant, Policy } from './types'

export function listBinding(list: BlockList): string {
  return JSON.stringify({
    id: list.id,
    mode: list.mode,
    enforceWhen: list.enforceWhen,
    patterns: list.patterns,
    exceptions: list.exceptions,
  })
}

export function signalBinding(list: BlockList, context: EvaluationContext): string {
  const names = new Set<string>()
  visitCondition(list.enforceWhen, (node) => {
    if ('signal' in node) names.add(node.signal)
  })
  return JSON.stringify([...names].sort().map((name) => [name, context.signals[name]]))
}

/** Persistence is trusted state, not an authorization boundary. Malformed grants are ignored. */
export function grantIsActive(grant: Grant, policy: Policy, context: EvaluationContext): boolean {
  const list = policy.lists.find((entry) => entry.id === grant.listId)
  if (
    !list ||
    list.mode !== 'soft' ||
    !list.patterns.includes(grant.pattern) ||
    typeof grant.id !== 'string' ||
    !grant.id.trim() ||
    !Number.isSafeInteger(grant.tabId) ||
    grant.tabId < 0 ||
    !Number.isFinite(grant.issuedAt) ||
    !Number.isFinite(grant.expiresAt) ||
    grant.issuedAt > context.now ||
    grant.expiresAt <= context.now ||
    grant.expiresAt > 8.64e15 ||
    grant.issuedAt < -8.64e15 ||
    grant.listBinding !== listBinding(list) ||
    grant.signalBinding !== signalBinding(list, context) ||
    !conditionMatches(list.enforceWhen, context)
  )
    return false
  // A missed stop/start must not revive a grant, even after worker suspension.
  if (collectSchedules(list.enforceWhen).length) {
    if (
      firstEnforcementEnd(list.enforceWhen, { ...context, now: grant.issuedAt }, context.now) !==
      null
    )
      return false
  }
  return true
}
