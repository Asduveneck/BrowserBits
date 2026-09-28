import { compileToDnr } from '@browserbits/blocker-core'
import type { Snapshot } from '../lib/model'

function ruleId(key: string): number {
  let hash = 2166136261
  for (const char of key) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619)
  return ((hash >>> 0) % 2147483646) + 1
}

export function chromeRules(snapshot: Snapshot, blockedPage: string) {
  const plan = compileToDnr(snapshot.policy, snapshot.context, [], {
    hardRedirectUrl: blockedPage,
  })
  const used = new Set<number>()
  const convert = (template: (typeof plan.dynamic)[number]): chrome.declarativeNetRequest.Rule => {
    const id = ruleId(template.key)
    if (used.has(id)) throw new Error('Blocking rule ID collision; edit one of the site rules')
    used.add(id)
    return {
      id,
      priority: template.priority,
      action:
        template.action.type === 'redirect'
          ? {
              type: 'redirect' as chrome.declarativeNetRequest.RuleActionType,
              redirect: { regexSubstitution: `${blockedPage}#\\0` },
            }
          : { type: template.action.type as chrome.declarativeNetRequest.RuleActionType },
      condition: {
        regexFilter: `${template.condition.regexFilter}.*$`,
        isUrlFilterCaseSensitive: true,
        resourceTypes: ['main_frame' as chrome.declarativeNetRequest.ResourceType],
      },
    }
  }
  return plan.dynamic.map(convert)
}

function canonical(value: unknown): string {
  return JSON.stringify(value, (_key, item: unknown) => {
    if (item && typeof item === 'object' && !Array.isArray(item)) {
      return Object.fromEntries(Object.entries(item).sort(([a], [b]) => a.localeCompare(b)))
    }
    return item
  })
}

export function diffRules(
  previous: chrome.declarativeNetRequest.Rule[],
  next: chrome.declarativeNetRequest.Rule[],
) {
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

export function validatedDestination(input: string): string {
  const url = new URL(input)
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) {
    throw new Error('Only HTTP(S) destinations without credentials are supported')
  }
  return url.href
}
