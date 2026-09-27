import { addExceptionRules } from './blocking-exception-rules'
import { compileToDnr } from '@browserbits/blocker-core'
import type { Grant } from '@browserbits/blocker-core'
import { gateUnmet } from '../lib/blocking'
import type {
  BlockingSettings,
  BlockingProgress,
  BlockingMode,
  blockingSnapshot,
} from '../lib/blocking'

export function ruleId(key: string): number {
  let hash = 2166136261
  for (const char of key) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619)
  return ((hash >>> 0) % 2147483646) + 1
}

export function chromeRules(
  settings: BlockingSettings,
  progress: BlockingProgress,
  snapshot: ReturnType<typeof blockingSnapshot>,
  grants: readonly Grant[],
  blockedPage: string,
) {
  const compiled = compileToDnr(snapshot.policy, snapshot.context, grants, {
    hardRedirectUrl: blockedPage,
    softRedirectUrl: blockedPage,
  })
  // Core exceptions have global prefix semantics; Focus Flow uses list-local subtrees.
  const base = {
    dynamic: compiled.dynamic.filter((rule) => rule.metadata.mode !== 'allow'),
    session: compiled.session,
  }
  const maxPriority = Math.max(
    0,
    ...base.dynamic.map((rule) => rule.priority),
    ...base.session.map((rule) => rule.priority),
  )
  const prioritize = (template: (typeof base.dynamic)[number]) => ({
    ...template,
    priority:
      template.priority +
      (gateUnmet(settings, progress, template.metadata.match.listId as BlockingMode)
        ? maxPriority + 1
        : 0),
    condition: { ...template.condition, regexFilter: `${template.condition.regexFilter}.*$` },
  })
  const plan = addExceptionRules(
    { dynamic: base.dynamic.map(prioritize), session: base.session.map(prioritize) },
    snapshot.policy,
    snapshot.context,
  )
  const used = new Set<number>()
  const convert = (template: (typeof plan.dynamic)[number]): chrome.declarativeNetRequest.Rule => {
    const id = ruleId(template.key)
    if (used.has(id)) throw new Error('Blocking rule ID collision; adjust the site lists')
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
        isUrlFilterCaseSensitive: true,
        regexFilter: template.condition.regexFilter,
        resourceTypes: ['main_frame' as chrome.declarativeNetRequest.ResourceType],
        ...(template.condition.tabIds ? { tabIds: [...template.condition.tabIds] } : {}),
      },
    }
  }
  return { dynamic: plan.dynamic.map(convert), session: plan.session.map(convert) }
}

export function diffRules(
  previous: chrome.declarativeNetRequest.Rule[],
  next: chrome.declarativeNetRequest.Rule[],
) {
  const old = new Map(previous.map((rule) => [rule.id, rule]))
  const desired = new Map(next.map((rule) => [rule.id, rule]))
  // Chrome may return object keys in a different order.
  const canonical = (value: unknown): string =>
    JSON.stringify(value, (_key, item: unknown) => {
      if (item && typeof item === 'object' && !Array.isArray(item))
        return Object.fromEntries(Object.entries(item).sort(([a], [b]) => a.localeCompare(b)))
      return item
    })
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
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password)
    throw new Error('Only HTTP(S) destinations without credentials are supported')
  return url.href
}
