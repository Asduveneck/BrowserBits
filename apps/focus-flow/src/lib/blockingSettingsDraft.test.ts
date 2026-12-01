import { describe, expect, it } from 'vitest'
import { DEFAULT_BLOCKING_SETTINGS } from './blocking'
import { blockingSettingsForSave } from './blockingSettingsDraft'

describe('saving blocking sections', () => {
  it('saves and normalizes one list without applying invalid drafts in other sections', () => {
    const saved = structuredClone(DEFAULT_BLOCKING_SETTINGS)
    const draft = structuredClone(saved)
    draft.soft.patterns = [' Example.COM ', 'example.com']
    draft.soft.exceptions = ['example.com/news']
    draft.soft.requireSessions = true
    draft.soft.sessions = 3
    draft.hard.sessions = 0
    draft.bypassMinutes = 0
    draft.enabled = true

    const result = blockingSettingsForSave(saved, draft, 'soft')
    expect(result.soft).toEqual({
      ...draft.soft,
      patterns: ['example.com'],
      exceptions: ['example.com/news/'],
    })
    expect(result.hard).toEqual(saved.hard)
    expect(result.bypassMinutes).toBe(saved.bypassMinutes)
    expect(result.enabled).toBe(saved.enabled)
    expect(saved).toEqual(DEFAULT_BLOCKING_SETTINGS)
  })

  it('toggles blocking without applying pending list or duration edits', () => {
    const saved = structuredClone(DEFAULT_BLOCKING_SETTINGS)
    saved.hard.patterns = ['example.com']
    const draft = structuredClone(saved)
    draft.enabled = true
    draft.hard.patterns = ['unfinished://']
    draft.bypassMinutes = 0
    expect(blockingSettingsForSave(saved, draft, 'enabled')).toEqual({ ...saved, enabled: true })
  })

  it('saves duration independently and rejects invalid durations', () => {
    const saved = structuredClone(DEFAULT_BLOCKING_SETTINGS)
    const draft = structuredClone(saved)
    draft.bypassMinutes = 10
    draft.soft.sessions = 0
    expect(blockingSettingsForSave(saved, draft, 'bypassMinutes')).toEqual({
      ...saved,
      bypassMinutes: 10,
    })
    for (const value of [0, 61, 1.5, NaN]) {
      draft.bypassMinutes = value
      expect(() => blockingSettingsForSave(saved, draft, 'bypassMinutes')).toThrow(
        '1–60 whole minutes',
      )
    }
  })

  it('rejects an invalid list without changing saved settings', () => {
    const saved = structuredClone(DEFAULT_BLOCKING_SETTINGS)
    const draft = structuredClone(saved)
    draft.hard.sessions = 0
    expect(() => blockingSettingsForSave(saved, draft, 'hard')).toThrow('positive whole number')
    expect(saved).toEqual(DEFAULT_BLOCKING_SETTINGS)
  })
})
