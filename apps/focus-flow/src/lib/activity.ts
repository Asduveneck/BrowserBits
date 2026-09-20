import type { Task, WorkSession, DelegationSession } from '../types'
import { parentIndex } from './taskTree'
import { formatDuration } from './workSessions'

export function taskSnapshot(tasks: Task[], id: string) {
  const chain: Task[] = []
  let i = tasks.findIndex((t) => t.id === id)
  while (i !== -1) {
    chain.unshift(tasks[i])
    i = parentIndex(tasks, i)
  }
  return {
    taskLabel: chain.at(-1)?.text || 'Untitled task',
    taskPath: chain.map((t) => t.text || 'Untitled task'),
    ancestorTaskIds: chain.slice(0, -1).map((t) => t.id),
  }
}
export function normalizeSession(
  s: Omit<WorkSession, 'kind' | 'taskPath' | 'ancestorTaskIds'> & Partial<WorkSession>,
): WorkSession {
  return {
    ...s,
    kind: s.kind ?? 'work',
    taskPath: s.taskPath ?? [s.taskLabel],
    ancestorTaskIds: s.ancestorTaskIds ?? [],
  }
}
export interface TimelineRow extends Omit<WorkSession, 'kind'> {
  kind: 'work' | 'review' | 'delegated'
  assignee?: string
  active?: boolean
}
export function timeline(
  sessions: WorkSession[],
  delegations: DelegationSession[],
  tasks: Task[],
  now: number,
): TimelineRow[] {
  return [
    ...sessions.map(normalizeSession),
    ...delegations.map((s) => ({ ...s, kind: 'delegated' as const })),
    ...tasks
      .filter((t) => t.delegation)
      .map((t) => ({
        id: `open-${t.id}`,
        taskId: t.id,
        ...taskSnapshot(tasks, t.id),
        kind: 'delegated' as const,
        assignee: t.delegation!.assignee,
        startedAt: t.delegation!.startedAt,
        endedAt: now,
        active: true,
      })),
  ].sort((a, b) => b.startedAt - a.startedAt)
}
export interface TaskTotal {
  id: string
  path: string[]
  ancestors: string[]
  direct: number
  subtasks: number
  rollup: number
  review: number
  delegated: number
}
export function taskTotals(rows: TimelineRow[], tasks: Task[]): TaskTotal[] {
  const totals = new Map<string, TaskTotal>()
  const ensure = (id: string, path: string[], ancestors: string[]) => {
    if (!totals.has(id))
      totals.set(id, {
        id,
        path,
        ancestors,
        direct: 0,
        subtasks: 0,
        rollup: 0,
        review: 0,
        delegated: 0,
      })
    return totals.get(id)!
  }
  for (const t of tasks) {
    const s = taskSnapshot(tasks, t.id)
    ensure(t.id, s.taskPath, s.ancestorTaskIds)
  }
  for (const r of rows) {
    const direct = ensure(r.taskId, r.taskPath, r.ancestorTaskIds)
    const duration = Math.max(0, r.endedAt - r.startedAt)
    const recipients = [
      direct,
      ...r.ancestorTaskIds.map((id, i) =>
        ensure(id, r.taskPath.slice(0, i + 1), r.ancestorTaskIds.slice(0, i)),
      ),
    ]
    for (const t of recipients) {
      if (r.kind === 'delegated') t.delegated += duration
      else {
        t.rollup += duration
        if (t.id === r.taskId) t.direct += duration
        else t.subtasks += duration
        if (r.kind === 'review') t.review += duration
      }
    }
  }
  // Historical ancestors can first appear after their descendants in the log.
  const ordered: TaskTotal[] = []
  const visited = new Set<string>()
  const visit = (t: TaskTotal) => {
    if (visited.has(t.id)) return
    visited.add(t.id)
    for (const id of t.ancestors) {
      const parent = totals.get(id)
      if (parent) visit(parent)
    }
    ordered.push(t)
  }
  for (const total of totals.values()) visit(total)
  return ordered
}
export function personalTotal(rows: TimelineRow[]) {
  return rows.reduce(
    (sum, r) => sum + (r.kind === 'delegated' ? 0 : Math.max(0, r.endedAt - r.startedAt)),
    0,
  )
}
export const activityTime = (ms: number) =>
  new Date(ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
export const activityDate = (ms: number) => new Date(ms).toLocaleDateString()
const escapeCell = (s: string) =>
  s
    .replace(/\\/g, '\\\\')
    .replace(/\|/g, '\\|')
    .replace(/[\r\n]+/g, ' ')
function table(headers: string[], rows: string[][]) {
  return [headers, headers.map(() => '---'), ...rows]
    .map((row) => `| ${row.map(escapeCell).join(' | ')} |`)
    .join('\n')
}
export function copyTimeline(rows: TimelineRow[]) {
  return table(
    ['Date', 'Task path', 'Activity', 'Assignee', 'Start', 'End', 'Duration'],
    rows.map((r) => [
      activityDate(r.startedAt),
      r.taskPath.join(' › '),
      r.kind === 'work' ? 'Work' : r.kind === 'review' ? 'Review' : 'Delegated',
      r.assignee ?? '—',
      activityTime(r.startedAt),
      r.active
        ? 'In progress'
        : `${activityDate(r.endedAt) !== activityDate(r.startedAt) ? activityDate(r.endedAt) + ' ' : ''}${activityTime(r.endedAt)}`,
      formatDuration(r.endedAt - r.startedAt),
    ]),
  )
}
export function copyTaskSummary(totals: TaskTotal[]) {
  return table(
    ['Task', 'Direct', 'Subtasks', 'Rollup', 'Review', 'Delegated'],
    totals.map((t) => [
      t.path.join(' › '),
      ...[t.direct, t.subtasks, t.rollup, t.review, t.delegated].map(formatDuration),
    ]),
  )
}
