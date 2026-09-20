import { describe, it, expect } from 'vitest'
import {
  normalizeSession,
  timeline,
  taskTotals,
  personalTotal,
  taskSnapshot,
  copyTimeline,
  copyTaskSummary,
} from './activity'
import type { Task, WorkSession } from '../types'
const tasks: Task[] = [
  { id: 'p', text: 'Parent', depth: 0, checked: false },
  { id: 'c', text: 'Child', depth: 1, checked: false },
]
const session = (taskId: string, kind: 'work' | 'review', start = 0): WorkSession => ({
  id: `${taskId}-${start}`,
  taskId,
  kind,
  ...taskSnapshot(tasks, taskId),
  startedAt: start,
  endedAt: start + 60000,
})
describe('activity records', () => {
  it('defaults legacy records without erasing labels', () => {
    expect(
      normalizeSession({
        id: 'old',
        taskId: 'gone',
        taskLabel: 'Old name',
        startedAt: 0,
        endedAt: 1,
      }),
    ).toMatchObject({ kind: 'work', taskPath: ['Old name'], ancestorTaskIds: [] })
  })
  it('counts direct and child time once, separating overlapping delegation', () => {
    const delegated = { ...session('c', 'work'), assignee: 'AI', endedAt: 180000 }
    const rows = timeline(
      [session('p', 'work'), session('c', 'review', 60000)],
      [delegated],
      tasks,
      180000,
    )
    const totals = taskTotals(rows, tasks)
    expect(totals[0]).toMatchObject({
      direct: 60000,
      subtasks: 60000,
      rollup: 120000,
      review: 60000,
      delegated: 180000,
    })
    expect(totals[1]).toMatchObject({ direct: 60000, subtasks: 0, rollup: 60000 })
    expect(personalTotal(rows)).toBe(120000)
  })
  it('preserves deleted and reparented ancestry', () => {
    const saved = session('c', 'work')
    const moved = [{ ...tasks[1], depth: 0, text: 'Renamed' }]
    const rows = timeline([saved], [], moved, 0)
    expect(rows[0].taskPath).toEqual(['Parent', 'Child'])
    expect(taskTotals(rows, moved).find((t) => t.id === 'p')?.subtasks).toBe(60000)
    expect(taskTotals(rows, []).find((t) => t.id === 'c')?.path).toEqual(['Parent', 'Child'])
  })
  it('includes concurrent open delegations with live elapsed time', () => {
    const open = tasks.map((t) => ({
      ...t,
      delegation: { status: 'delegated' as const, assignee: 'AI', startedAt: 0 },
    }))
    const rows = timeline([], [], open, 120000)
    expect(rows).toHaveLength(2)
    expect(rows.every((r) => r.active && r.endedAt === 120000)).toBe(true)
    expect(personalTotal(rows)).toBe(0)
    expect(copyTimeline(rows)).toContain('In progress')
  })
  it('exports Markdown columns, paths and escaped text', () => {
    const rows = timeline([session('c', 'review')], [], tasks, 0)
    expect(copyTimeline(rows)).toContain(
      '| Date | Task path | Activity | Assignee | Start | End | Duration |',
    )
    expect(copyTimeline(rows)).toContain('| Parent › Child | Review | — |')
    expect(copyTaskSummary(taskTotals(rows, tasks))).toContain(
      '| Parent | 0m | 1m | 1m | 1m | 0m |',
    )
    rows[0].taskPath = ['A | B\nC']
    expect(copyTimeline(rows)).toContain('A \\| B C')
  })
})
