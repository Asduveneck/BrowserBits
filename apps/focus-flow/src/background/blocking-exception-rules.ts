import { isEnforced, parsePattern } from '@browserbits/blocker-core'
import type { DnrRuleTemplate, Policy, EvaluationContext } from '@browserbits/blocker-core'
import { exceptionRegions, intersectRegions, regionRegex } from '../lib/blockingExceptions'

/**
 * Chrome allow rules are global, whereas these exceptions exempt only their list.
 * Above the base rules: allow each exception, restore the other list's matching
 * rules/grants, then allow overlaps of both lists' exceptions. There are exactly
 * two lists. Region intersections retain the original candidate/grant priorities.
 */
export function addExceptionRules(
  plan: { dynamic: DnrRuleTemplate[]; session: DnrRuleTemplate[] },
  policy: Policy,
  context: EvaluationContext,
): { dynamic: DnrRuleTemplate[]; session: DnrRuleTemplate[] } {
  const active = policy.lists.filter((list) => isEnforced(list.enforceWhen, context))
  const exceptions = active.flatMap((list) =>
    list.exceptions.flatMap((pattern) =>
      exceptionRegions(pattern).map((region) => ({ listId: list.id, pattern, region })),
    ),
  )
  if (!exceptions.length) return plan
  const base = [...plan.dynamic, ...plan.session]
  const max = Math.max(0, ...base.map((rule) => rule.priority))
  const exceptionPriority = max + 1
  const dynamic = [...plan.dynamic]
  const session = [...plan.session]
  const add = (rule: DnrRuleTemplate, temporary = false) => {
    const target = temporary ? session : dynamic
    target.push(rule)
    // Every emitted rule is regex-based; avoid constructing an unbounded cross product.
    if (target.length > 1000)
      throw new Error(
        'Too many exception combinations for the browser. Reduce site or exception patterns.',
      )
  }
  for (const exception of exceptions) {
    const key = JSON.stringify(['exception', exception.listId, exception.region])
    add({
      key,
      priority: exceptionPriority,
      action: { type: 'allow' },
      condition: {
        regexFilter: regionRegex(exception.region),
        isUrlFilterCaseSensitive: true,
        resourceTypes: ['main_frame'],
      },
      metadata: { mode: 'allow', match: { listId: exception.listId, pattern: exception.pattern } },
    })
    for (const rule of base) {
      if (rule.metadata.match.listId === exception.listId) continue
      const pattern = parsePattern(rule.metadata.match.pattern)
      const overlap = intersectRegions(exception.region, {
        hostname: pattern.hostname,
        path: pattern.pathPrefix,
        exact: false,
      })
      if (!overlap) continue
      add(
        {
          ...rule,
          key: JSON.stringify(['exception-restore', key, rule.key]),
          priority: exceptionPriority + rule.priority,
          condition: { ...rule.condition, regexFilter: regionRegex(overlap) },
        },
        rule.metadata.grantId !== undefined,
      )
    }
  }
  for (let i = 0; i < exceptions.length; i++) {
    for (let j = i + 1; j < exceptions.length; j++) {
      const a = exceptions[i],
        b = exceptions[j]
      if (a.listId === b.listId) continue
      const overlap = intersectRegions(a.region, b.region)
      if (!overlap) continue
      add({
        key: JSON.stringify(['exception-overlap', a.listId, a.region, b.listId, b.region]),
        priority: exceptionPriority + max + 1,
        action: { type: 'allow' },
        condition: {
          regexFilter: regionRegex(overlap),
          isUrlFilterCaseSensitive: true,
          resourceTypes: ['main_frame'],
        },
        metadata: { mode: 'allow', match: { listId: a.listId, pattern: a.pattern } },
      })
    }
  }
  return { dynamic, session }
}
