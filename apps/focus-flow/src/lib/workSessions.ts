// Pure helpers for turning a flat WorkSession[] log into per-task totals and
// history. Kept separate from the hook/component so grouping logic is
// unit-testable without Chrome globals.
import type { WorkSession } from '../types'

export interface TaskSessionSummary {
  taskId: string
  totalMs: number
  sessions: WorkSession[] // newest first
}

/** Groups sessions by task, most recently worked-on task first. */
export function summarizeWorkSessions(sessions: WorkSession[]): TaskSessionSummary[] {
  const byTask = new Map<string, WorkSession[]>()
  for (const session of sessions) {
    const list = byTask.get(session.taskId) ?? []
    list.push(session)
    byTask.set(session.taskId, list)
  }

  const summaries: TaskSessionSummary[] = []
  for (const [taskId, taskSessions] of byTask) {
    const sorted = [...taskSessions].sort((a, b) => b.startedAt - a.startedAt)
    const totalMs = sorted.reduce((sum, s) => sum + (s.endedAt - s.startedAt), 0)
    summaries.push({ taskId, totalMs, sessions: sorted })
  }

  summaries.sort((a, b) => b.sessions[0].startedAt - a.sessions[0].startedAt)
  return summaries
}

/** "1h 24m" / "8m" style duration formatting. */
export function formatDuration(ms: number): string {
  const totalMinutes = Math.round(ms / 60000)
  const h = Math.floor(totalMinutes / 60)
  const m = totalMinutes % 60
  return h === 0 ? `${m}m` : `${h}h ${m}m`
}
