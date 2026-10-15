import { candidates } from './candidates'
import { grantIsActive } from './grant-state'
import { validateContext } from './validation'
import type {
  DnrCompileOptions,
  DnrPlan,
  DnrRuleTemplate,
  EvaluationContext,
  Grant,
  ParsedPattern,
  Policy,
} from './types'

const escapeRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

function regexFilter(pattern: ParsedPattern): string {
  // URL serialization lowercases DNS hosts; paths remain case-sensitive.
  const host = escapeRegex(pattern.hostname)
  const path = escapeRegex(pattern.pathPrefix || '/')
  // Match the whole URL so a DNR regexSubstitution `\0` carries all of it.
  return `^https?://(?:[^/?#@]*@)?(?:[^/?#:@]+\\.)?${host}\\.?(?::[0-9]+)?${path}.*$`
}

function validateRedirect(url: string | undefined, field: string): void {
  if (url === undefined) return
  let parsed: URL
  try {
    parsed = new URL(url)
  } catch {
    throw new Error(`${field}: expected an absolute redirect URL`)
  }
  if (
    !['http:', 'https:', 'chrome-extension:', 'moz-extension:'].includes(parsed.protocol) ||
    !parsed.hostname ||
    parsed.username ||
    parsed.password
  ) {
    throw new Error(`${field}: expected an HTTP(S) or extension URL without credentials`)
  }
}

/** Templates deliberately omit Chrome's numeric IDs and have no Chrome type dependency. */
export function compileToDnr(
  policy: Policy,
  context: EvaluationContext,
  grants: readonly Grant[],
  options: DnrCompileOptions,
): DnrPlan {
  validateContext(context, policy.signals)
  validateRedirect(options.hardRedirectUrl, 'hardRedirectUrl')
  validateRedirect(options.softRedirectUrl, 'softRedirectUrl')
  const ordered = candidates(policy, context)
  if (ordered.length > 1_000_000_000) throw new Error('DNR priority range exhausted')
  const dynamic: DnrRuleTemplate[] = []
  const session: DnrRuleTemplate[] = []
  const active = grants.filter((grant) => grantIsActive(grant, policy, context))
  const ids = new Set<string>()
  for (const grant of active) {
    if (ids.has(grant.id)) throw new Error(`grants: duplicate ID ${grant.id}`)
    ids.add(grant.id)
  }
  for (const [index, candidate] of ordered.entries()) {
    const { mode, listId, pattern } = candidate
    const priority = index * 2 + 1
    const match = { listId, pattern: pattern.normalized }
    const condition: DnrRuleTemplate['condition'] = {
      regexFilter: regexFilter(pattern),
      isUrlFilterCaseSensitive: true,
      resourceTypes: ['main_frame'],
    }
    const target = mode === 'hard' ? options.hardRedirectUrl : options.softRedirectUrl
    if (mode === 'soft' && target === undefined)
      throw new Error('softRedirectUrl: required for enforced soft patterns')
    const action: DnrRuleTemplate['action'] =
      mode === 'allow'
        ? { type: 'allow' }
        : target !== undefined
          ? { type: 'redirect', redirect: { url: target } }
          : { type: 'block' }
    dynamic.push({
      key: JSON.stringify(['list', listId, mode, pattern.normalized]),
      priority,
      action,
      condition,
      metadata: { mode, match },
    })
    if (mode === 'soft') {
      const matchingGrants = active
        .filter((grant) => grant.listId === listId && grant.pattern === pattern.normalized)
        .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
      // Equivalent overlapping grants emit one rule per candidate/tab, avoiding ambiguous metadata ties.
      const tabs = new Set<number>()
      for (const grant of matchingGrants) {
        if (tabs.has(grant.tabId)) continue
        tabs.add(grant.tabId)
        session.push({
          key: JSON.stringify(['grant', listId, pattern.normalized, grant.tabId]),
          priority: priority + 1,
          action: { type: 'allow' },
          condition: { ...condition, tabIds: [grant.tabId] },
          metadata: { mode: 'allow', match, grantId: grant.id },
        })
      }
    }
  }
  return { dynamic, session }
}
