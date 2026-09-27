import { describe, expect, it } from 'vitest'
import { createGrant } from '@browserbits/blocker-core'
import {
  DEFAULT_BLOCKING_SETTINGS,
  blockingSnapshot,
  blockingDecision,
  completeFocus,
  readProgress,
  parseBlockingSettings,
  blockingOrigins,
  nextMidnight,
} from './blocking'
import type { AccessRule, BlockingSettings } from './blocking'

const morning = new Date(2026, 8, 26, 9).getTime()
const evening = new Date(2026, 8, 26, 19).getTime()
const progress = { ...readProgress(undefined, morning), completed: 2 }
const focus = { running: true, mode: 'work' as const }
const url = 'https://example.com/news'
function settings(access: AccessRule = 'never'): BlockingSettings {
  const value = structuredClone(DEFAULT_BLOCKING_SETTINGS)
  value.enabled = true
  value.soft.patterns = ['example.com']
  value.soft.access = access
  return value
}

describe('automatic allowances', () => {
  it.each(['never', 'breaks', 'time', 'breaks-or-time'] as const)(
    '%s combines clock and running break rules',
    (access) => {
      const value = settings(access)
      for (const now of [morning, evening]) {
        for (const mode of ['work', 'short_break', 'long_break'] as const) {
          for (const running of [false, true]) {
            const snapshot = blockingSnapshot(value, progress, { mode, running }, now)
            const allowed =
              ((access === 'breaks' || access === 'breaks-or-time') &&
                running &&
                mode !== 'work') ||
              ((access === 'time' || access === 'breaks-or-time') && now === evening)
            expect(blockingDecision(value, progress, snapshot, url, 1, []).mode).toBe(
              allowed ? 'allow' : 'soft',
            )
          }
        }
      }
    },
  )
  it('includes the unlock minute, reblocks at midnight, and supports 00:00', () => {
    const value = settings('time')
    for (const [hour, minute, expected] of [
      [17, 59, 'soft'],
      [18, 0, 'allow'],
      [23, 59, 'allow'],
      [0, 0, 'soft'],
    ] as const) {
      expect(
        blockingDecision(
          value,
          progress,
          blockingSnapshot(value, progress, focus, new Date(2026, 8, 26, hour, minute).getTime()),
          url,
          1,
          [],
        ).mode,
      ).toBe(expected)
    }
    value.soft.unlockTime = '00:00'
    expect(
      blockingDecision(
        value,
        progress,
        blockingSnapshot(value, progress, focus, morning),
        url,
        1,
        [],
      ).mode,
    ).toBe('allow')
  })
})

it('gates override every allowance, including overlapping more-specific soft entries', () => {
  const value = settings('breaks-or-time')
  value.soft.patterns = ['example.com/news']
  value.hard = {
    ...value.hard,
    patterns: ['example.com'],
    requireSessions: true,
    sessions: 3,
    access: 'breaks-or-time',
  }
  const snapshot = blockingSnapshot(
    value,
    progress,
    { running: true, mode: 'short_break' },
    evening,
  )
  const decision = blockingDecision(value, progress, snapshot, url, 1, [])
  expect(decision.mode).toBe('hard')
  expect(decision).toHaveProperty('match.listId', 'hard')
  const earned = { ...progress, completed: 3 }
  expect(
    blockingDecision(value, earned, blockingSnapshot(value, earned, focus, evening), url, 1, [])
      .mode,
  ).toBe('allow')
})
it('an unmet soft gate becomes hard; gates can be disabled independently', () => {
  const value = settings()
  value.soft.requireSessions = true
  value.soft.sessions = 3
  expect(
    blockingDecision(value, progress, blockingSnapshot(value, progress, focus, morning), url, 1, [])
      .mode,
  ).toBe('hard')
  value.soft.requireSessions = false
  expect(
    blockingDecision(value, progress, blockingSnapshot(value, progress, focus, morning), url, 1, [])
      .mode,
  ).toBe('soft')
  value.enabled = false
  expect(
    blockingDecision(value, progress, blockingSnapshot(value, progress, focus, morning), url, 1, [])
      .mode,
  ).toBe('allow')
})
it('soft grants are tab scoped and expire', () => {
  const value = settings()
  const snapshot = blockingSnapshot(value, progress, focus, morning)
  const grant = createGrant({
    id: 'one',
    url,
    policy: snapshot.policy,
    context: { ...snapshot.context, tabId: 1 },
    durationMs: 300_000,
  })
  expect(blockingDecision(value, progress, snapshot, url, 1, [grant]).mode).toBe('allow')
  expect(blockingDecision(value, progress, snapshot, url, 2, [grant]).mode).toBe('soft')
  expect(
    blockingDecision(
      value,
      progress,
      blockingSnapshot(value, progress, focus, morning + 300_000),
      url,
      1,
      [grant],
    ).mode,
  ).toBe('soft')
})
it('normalizes patterns and validates settings and domain permissions', () => {
  const value = settings()
  value.soft.patterns = ['EXAMPLE.com', 'example.com']
  expect(parseBlockingSettings(value).soft.patterns).toEqual(['example.com'])
  expect(blockingOrigins(value)).toEqual([
    'http://*.example.com./*',
    'http://*.example.com/*',
    'https://*.example.com./*',
    'https://*.example.com/*',
  ])
  expect(() => parseBlockingSettings({ ...value, bypassMinutes: 0 })).toThrow('1–60')
  expect(() => parseBlockingSettings({ ...value, soft: { ...value.soft, sessions: 1.5 } })).toThrow(
    'whole number',
  )
  expect(() =>
    parseBlockingSettings({ ...value, soft: { ...value.soft, patterns: ['https://example.com'] } }),
  ).toThrow('soft site 1')
})
it('counts once per session, resets daily, preserves the completion marker on manual/daily reset', () => {
  const first = completeFocus(readProgress(undefined, morning), morning)
  expect(first.completed).toBe(1)
  expect(completeFocus(first, morning).completed).toBe(1)
  const manual = { ...first, completed: 0 }
  expect(completeFocus(manual, morning).completed).toBe(0)
  const tomorrow = nextMidnight(morning)
  expect(readProgress(first, tomorrow)).toMatchObject({ completed: 0, countedCurrentSession: true })
  expect(completeFocus(first, tomorrow).completed).toBe(0)
  expect(completeFocus({ ...first, countedCurrentSession: false }, tomorrow).completed).toBe(1)
})
it('starts zero without inferring history and discards malformed counters', () => {
  expect(readProgress(undefined, morning).completed).toBe(0)
  expect(readProgress({ ...progress, completed: -1 }, morning).completed).toBe(0)
})

it('requests explicit HTTP/HTTPS domain access once across both lists and path variants', () => {
  const value = settings()
  value.soft.patterns = ['example.com/news', 'EXAMPLE.com']
  value.hard.patterns = ['example.com/sports']
  // Each origin must fit one of the manifest's separate HTTP/HTTPS permissions.
  // A *:// origin is rejected by Chrome, even though their union covers both schemes.
  expect(blockingOrigins(value)).toEqual([
    'http://*.example.com./*',
    'http://*.example.com/*',
    'https://*.example.com./*',
    'https://*.example.com/*',
  ])
  value.enabled = false
  expect(blockingOrigins(value)).toEqual([])
})

it('migrates saved lists without exceptions and validates exception input', () => {
  const value = settings()
  const legacy = JSON.parse(JSON.stringify(value))
  delete legacy.soft.exceptions
  delete legacy.hard.exceptions
  expect(parseBlockingSettings(legacy).soft.exceptions).toEqual([])
  value.soft.exceptions = ['REDDIT.com/r/programming', 'reddit.com/r/programming/']
  expect(parseBlockingSettings(value).soft.exceptions).toEqual(['reddit.com/r/programming/'])
  expect(() =>
    parseBlockingSettings({
      ...value,
      hard: { ...value.hard, exceptions: ['https://reddit.com'] },
    }),
  ).toThrow('hard exception 1')
})
it.each(['soft', 'hard'] as const)(
  '%s exceptions exempt only their own list, including its gate',
  (mode) => {
    const value = settings()
    value.soft.patterns = []
    value.hard.patterns = []
    value[mode].patterns = ['reddit.com']
    value[mode].exceptions = ['reddit.com/r/programming/']
    value[mode].requireSessions = true
    value[mode].sessions = 3
    const decision = (url: string) =>
      blockingDecision(
        value,
        progress,
        blockingSnapshot(value, progress, focus, morning),
        url,
        1,
        [],
      ).mode
    expect(decision('https://reddit.com/r/programming')).toBe('allow')
    expect(decision('https://reddit.com/r/programming/comments/post')).toBe('allow')
    expect(decision('https://reddit.com/r/programminghumor')).toBe('hard')
    const other = mode === 'soft' ? 'hard' : 'soft'
    value[other].patterns = ['reddit.com']
    expect(decision('https://reddit.com/r/programming')).toBe(other)
    value[other].exceptions = ['reddit.com/r/programming/']
    expect(decision('https://reddit.com/r/programming')).toBe('allow')
  },
)
