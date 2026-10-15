import { describe, expect, it } from 'vitest'
import type { DnrRuleTemplate } from '@browserbits/blocker-core'
import { diffRules, toDnrRules, validatedDestination } from './rules'

const page = 'chrome-extension://test/blocked.html'

function template(key: string, overrides: Partial<DnrRuleTemplate> = {}): DnrRuleTemplate {
  return {
    key,
    priority: 1,
    action: { type: 'redirect', redirect: { url: page } },
    condition: {
      regexFilter: '^https?://example\\.com/.*$',
      isUrlFilterCaseSensitive: true,
      resourceTypes: ['main_frame'],
    },
    metadata: { mode: 'hard', match: { listId: 'list', pattern: 'example.com' } },
    ...overrides,
  }
}

describe('toDnrRules', () => {
  it('redirects to the template destination with the blocked URL as fragment', () => {
    const [rule] = toDnrRules({ dynamic: [template('a')], session: [] }).dynamic
    expect(rule.action).toEqual({
      type: 'redirect',
      redirect: { regexSubstitution: `${page}#\\0` },
    })
    expect(rule.condition).toEqual({
      isUrlFilterCaseSensitive: true,
      regexFilter: '^https?://example\\.com/.*$',
      resourceTypes: ['main_frame'],
    })
  })

  it('keeps tab scoping and gives stable, distinct IDs across both rule sets', () => {
    const grant = template('b', {
      action: { type: 'allow' },
      condition: { ...template('b').condition, tabIds: [7] },
    })
    const first = toDnrRules({ dynamic: [template('a')], session: [grant] })
    const again = toDnrRules({ dynamic: [template('a')], session: [grant] })
    expect(first).toEqual(again)
    expect(first.session[0].condition.tabIds).toEqual([7])
    expect(first.session[0].id).not.toBe(first.dynamic[0].id)
  })

  it('rejects duplicate keys rather than overwriting a rule', () => {
    expect(() => toDnrRules({ dynamic: [template('a')], session: [template('a')] })).toThrow()
  })
})

describe('diffRules', () => {
  it('ignores key order and replaces changed bodies under the same ID', () => {
    const { dynamic } = toDnrRules({ dynamic: [template('a'), template('b')], session: [] })
    const reordered = dynamic.map((rule) => Object.fromEntries(Object.entries(rule).reverse()))
    expect(diffRules(dynamic, reordered as typeof dynamic)).toEqual({
      removeRuleIds: [],
      addRules: [],
    })
    const changed = [{ ...dynamic[0], priority: 5 }, dynamic[1]]
    expect(diffRules(dynamic, changed)).toEqual({
      removeRuleIds: [dynamic[0].id],
      addRules: [changed[0]],
    })
  })

  it('treats the null fields Firefox returns as unset', () => {
    const { dynamic } = toDnrRules({ dynamic: [template('a')], session: [] })
    const installed = dynamic.map((rule) => ({
      ...rule,
      condition: { ...rule.condition, urlFilter: null, tabIds: null },
      action: { ...rule.action, requestHeaders: null },
    }))
    expect(diffRules(installed as unknown as typeof dynamic, dynamic)).toEqual({
      removeRuleIds: [],
      addRules: [],
    })
  })
})

describe('validatedDestination', () => {
  it('rejects unsafe destination schemes and credentials', () => {
    for (const url of [
      'javascript:alert(1)',
      'chrome://settings',
      'https://u:p@example.com',
      'garbage',
    ])
      expect(() => validatedDestination(url)).toThrow()
    expect(validatedDestination('https://example.com/a%2Fb?q=%26')).toBe(
      'https://example.com/a%2Fb?q=%26',
    )
  })
})
