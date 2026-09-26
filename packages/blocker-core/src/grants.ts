import { evaluate } from './evaluate'
import { grantIsActive, listBinding, signalBinding } from './grant-state'
import { collectSchedules, firstEnforcementEnd, SEARCH_WINDOW_MS } from './schedules'
import { validateContext } from './validation'
import type { CreateGrantInput, Grant, ReconcileGrantsInput } from './types'

export function createGrant(input: CreateGrantInput): Grant {
  const { policy, context, durationMs, id, url } = input
  if (!id.trim()) throw new Error('grant.id: expected a nonempty string')
  if (!Number.isSafeInteger(context.tabId) || context.tabId === undefined || context.tabId < 0) {
    throw new Error('context.tabId: expected a nonnegative safe integer')
  }
  if (
    !Number.isFinite(durationMs) ||
    durationMs <= 0 ||
    context.now + durationMs > 8.64e15 ||
    context.now + durationMs <= context.now
  ) {
    throw new Error('grant.durationMs: expected a positive representable duration')
  }
  const decision = evaluate(url, policy, context)
  if (decision.mode !== 'soft')
    throw new Error('grant: navigation must have a winning soft decision')
  const list = policy.lists.find((entry) => entry.id === decision.match.listId)!
  let expiresAt = context.now + durationMs
  if (collectSchedules(list.enforceWhen).length) {
    const searchUntil = Math.min(expiresAt, context.now + SEARCH_WINDOW_MS)
    expiresAt = firstEnforcementEnd(list.enforceWhen, context, searchUntil) ?? expiresAt
  }
  return Object.freeze({
    id,
    listId: list.id,
    pattern: decision.match.pattern,
    tabId: context.tabId,
    issuedAt: context.now,
    expiresAt,
    listBinding: listBinding(list),
    signalBinding: signalBinding(list, context),
  })
}

/** The adapter must persist the returned collection; removed grants never return. */
export function reconcileGrants(input: ReconcileGrantsInput): readonly Grant[] {
  const { grants, previous, next } = input
  validateContext(previous.context, previous.policy.signals)
  validateContext(next.context, next.policy.signals)
  // A backwards clock invalidates grants rather than extending their real lifetime.
  if (next.context.now < previous.context.now) return []
  const retained = grants.filter(
    (grant) =>
      grantIsActive(grant, previous.policy, previous.context) &&
      grantIsActive(grant, next.policy, next.context),
  )
  return Object.freeze(retained)
}
