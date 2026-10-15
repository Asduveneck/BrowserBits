import { describe, expect, it } from 'vitest'
import { snapshot } from '../lib/model'
import type { Settings } from '../lib/model'
import { diffRules } from '@browserbits/blocker-dnr'
import { dnrRules } from './rules'

const settings: Settings = {
  version: 1,
  enabled: true,
  rules: [
    {
      id: 'reddit',
      target: { type: 'domain', domain: 'reddit.com' },
      conditions: [],
      action: { type: 'block' },
      enabled: true,
    },
  ],
}

describe('Attention Guard Chrome rule adapter', () => {
  it('compiles an active domain rule into a top-level redirect', () => {
    const rules = dnrRules(
      snapshot(settings, { deepWorkEndsAt: null, overrides: [] }, Date.now()),
      'chrome-extension://attention-guard/blocked.html',
    )

    expect(rules).toHaveLength(1)
    expect(rules[0].action).toEqual({
      type: 'redirect',
      redirect: {
        regexSubstitution: 'chrome-extension://attention-guard/blocked.html#\\0',
      },
    })
    expect(rules[0].condition.resourceTypes).toEqual(['main_frame'])
    expect(rules[0].condition.regexFilter).toContain('reddit\\.com')
  })

  it('removes the rule while its target has temporary access', () => {
    const now = Date.now()
    const rules = dnrRules(
      snapshot(
        settings,
        {
          deepWorkEndsAt: null,
          overrides: [
            { id: 'access', targetKey: 'domain:reddit.com', expiresAt: now + 5 * 60_000 },
          ],
        },
        now,
      ),
      'chrome-extension://attention-guard/blocked.html',
    )

    expect(rules).toEqual([])
  })

  it('diffs complete rule bodies, not only stable IDs', () => {
    const original = dnrRules(
      snapshot(settings, { deepWorkEndsAt: null, overrides: [] }, Date.now()),
      'chrome-extension://attention-guard/blocked.html',
    )
    const changed = original.map((rule) => ({ ...rule, priority: (rule.priority ?? 1) + 1 }))

    expect(diffRules(original, changed)).toEqual({
      removeRuleIds: [original[0].id],
      addRules: changed,
    })
  })
})
