import type { DnrRuleTemplate } from '@browserbits/blocker-core'

type Rule = chrome.declarativeNetRequest.Rule

/** Stable FNV-1a hash of a template key into the positive DNR rule ID range. */
function ruleId(key: string): number {
  let hash = 2166136261
  for (const char of key) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619)
  return ((hash >>> 0) % 2147483646) + 1
}

/**
 * Converts core templates to DNR rules. Redirects append the blocked URL as the
 * destination's fragment (`<page>#<url>`); read it back with `validatedDestination`.
 */
export function toDnrRules(plan: {
  readonly dynamic: readonly DnrRuleTemplate[]
  readonly session: readonly DnrRuleTemplate[]
}): { dynamic: Rule[]; session: Rule[] } {
  const used = new Set<number>()
  const convert = (template: DnrRuleTemplate): Rule => {
    const id = ruleId(template.key)
    if (used.has(id)) throw new Error('Blocking rule ID collision; change one of the site patterns')
    used.add(id)
    return {
      id,
      priority: template.priority,
      action:
        template.action.type === 'redirect'
          ? {
              type: 'redirect' as chrome.declarativeNetRequest.RuleActionType,
              redirect: { regexSubstitution: `${template.action.redirect.url}#\\0` },
            }
          : { type: template.action.type as chrome.declarativeNetRequest.RuleActionType },
      condition: {
        isUrlFilterCaseSensitive: true,
        regexFilter: template.condition.regexFilter,
        resourceTypes: ['main_frame' as chrome.declarativeNetRequest.ResourceType],
        ...(template.condition.tabIds ? { tabIds: [...template.condition.tabIds] } : {}),
      },
    }
  }
  return { dynamic: plan.dynamic.map(convert), session: plan.session.map(convert) }
}

// Chrome may return object keys in a different order; Firefox returns every
// unset optional field as null.
function canonical(value: unknown): string {
  return JSON.stringify(value, (_key, item: unknown) => {
    if (item && typeof item === 'object' && !Array.isArray(item))
      return Object.fromEntries(
        Object.entries(item)
          .filter(([, field]) => field !== null)
          .sort(([a], [b]) => a.localeCompare(b)),
      )
    return item
  })
}

/** The minimal update that turns the installed rules into the desired ones. */
export function diffRules(previous: Rule[], next: Rule[]) {
  const old = new Map(previous.map((rule) => [rule.id, rule]))
  const desired = new Map(next.map((rule) => [rule.id, rule]))
  return {
    removeRuleIds: previous
      .filter(
        (rule) => !desired.has(rule.id) || canonical(rule) !== canonical(desired.get(rule.id)),
      )
      .map((rule) => rule.id),
    addRules: next.filter(
      (rule) => !old.has(rule.id) || canonical(rule) !== canonical(old.get(rule.id)),
    ),
  }
}

/** Accepts only HTTP(S) destinations without credentials, e.g. from a blocked-page fragment. */
export function validatedDestination(input: string): string {
  const url = new URL(input)
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password)
    throw new Error('Only HTTP(S) destinations without credentials are supported')
  return url.href
}
