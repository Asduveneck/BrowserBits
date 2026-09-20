import { describe, it, expect } from 'vitest'
import { summarizeWorkSessions, formatDuration } from './workSessions'
import type { WorkSession } from '../types'

function s(id: string, taskId: string, startedAt: number, endedAt: number): WorkSession {
  return {
    id,
    taskId,
    taskLabel: taskId,
    startedAt,
    endedAt,
    kind: 'work',
    taskPath: [taskId],
    ancestorTaskIds: [],
  }
}

describe('summarizeWorkSessions', () => {
  it('groups sessions by task and sums duration', () => {
    const sessions = [
      s('1', 'A', 0, 5 * 60_000),
      s('2', 'A', 10 * 60_000, 15 * 60_000),
      s('3', 'B', 20 * 60_000, 25 * 60_000),
    ]

    const summaries = summarizeWorkSessions(sessions)
    const a = summaries.find((x) => x.taskId === 'A')!
    const b = summaries.find((x) => x.taskId === 'B')!

    expect(a.totalMs).toBe(10 * 60_000)
    expect(a.sessions).toHaveLength(2)
    expect(b.totalMs).toBe(5 * 60_000)
  })

  it('orders each task group newest session first', () => {
    const sessions = [s('1', 'A', 0, 60_000), s('2', 'A', 5 * 60_000, 6 * 60_000)]
    const [summary] = summarizeWorkSessions(sessions)
    expect(summary.sessions.map((x) => x.id)).toEqual(['2', '1'])
  })

  it('orders task groups by most recent activity first', () => {
    const sessions = [s('1', 'A', 0, 60_000), s('2', 'B', 5 * 60_000, 6 * 60_000)]
    const summaries = summarizeWorkSessions(sessions)
    expect(summaries.map((x) => x.taskId)).toEqual(['B', 'A'])
  })

  it('returns an empty array for no sessions', () => {
    expect(summarizeWorkSessions([])).toEqual([])
  })
})

describe('formatDuration', () => {
  it('formats sub-hour durations as minutes only', () => {
    expect(formatDuration(8 * 60_000)).toBe('8m')
  })

  it('formats durations over an hour as hours and minutes', () => {
    expect(formatDuration(84 * 60_000)).toBe('1h 24m')
  })

  it('rounds to the nearest minute', () => {
    expect(formatDuration(90_000)).toBe('2m')
  })
})
