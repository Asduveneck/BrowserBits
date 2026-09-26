import { describe, expect, it } from 'vitest'
import { DEFAULT_HEALTHY_BREAK_SETTINGS, normalizeHealthyBreakSettings } from './healthyBreaks'

describe('healthy break settings', () => {
  it('restores defaults for missing persisted suggestions', () => {
    const settings = normalizeHealthyBreakSettings({ suggestions: undefined })
    expect(settings.suggestions).toEqual(DEFAULT_HEALTHY_BREAK_SETTINGS.suggestions)
  })
})
