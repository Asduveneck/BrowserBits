import { candidates } from './candidates'
import { grantIsActive } from './grant-state'
import { matchesParsedUrl, parseNavigation } from './patterns'
import { validateContext } from './validation'
import type { Decision, Grant, NavigationContext, Policy } from './types'

export function evaluate(
  url: string,
  policy: Policy,
  context: NavigationContext,
  grants: readonly Grant[] = [],
): Decision {
  validateContext(context, policy.signals)
  const parsed = parseNavigation(url)
  if (typeof parsed === 'string') return { mode: 'allow', reason: parsed }
  const winner = [...candidates(policy, context)]
    .reverse()
    .find((candidate) => matchesParsedUrl(parsed, candidate.pattern))
  if (!winner) return { mode: 'allow', reason: 'no-match' }
  const match = { listId: winner.listId, pattern: winner.pattern.normalized }
  if (winner.mode === 'allow') return { mode: 'allow', reason: 'exception', match }
  if (winner.mode === 'soft') {
    const grant = [...grants]
      .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
      .find(
        (entry) =>
          entry.tabId === context.tabId &&
          entry.listId === winner.listId &&
          entry.pattern === winner.pattern.normalized &&
          grantIsActive(entry, policy, context),
      )
    if (grant) return { mode: 'allow', reason: 'grant', match, grantId: grant.id }
  }
  return { mode: winner.mode, reason: 'pattern', match }
}
