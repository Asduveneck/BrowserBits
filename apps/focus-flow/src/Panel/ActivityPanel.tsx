import { Fragment, useEffect, useState } from 'react'
import type { Task } from '../types'
import { ActivityEditor } from '../components/ActivityEditor'
import { useActivity } from '../hooks/useActivity'
import { useWorkSessions } from '../hooks/useWorkSessions'
import {
  timeline,
  taskTotals,
  personalTotal,
  copyTimeline,
  copyTaskSummary,
  activityDate,
  activityTime,
} from '../lib/activity'
import { formatDuration } from '../lib/workSessions'
export function ActivityPanel({ tasks }: { tasks: Task[] }) {
  const { sessions, deleteSession, updateSession } = useWorkSessions()
  const { delegations, now, clearHistory, deleteDelegation, updateDelegation } = useActivity()
  const [mode, setMode] = useState<'timeline' | 'tasks'>('timeline')
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set())
  const [editingId, setEditingId] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<{ message: string; error?: boolean } | null>(null)
  const [clearing, setClearing] = useState(false)
  const rows = timeline(sessions, delegations, tasks, now)
  const totals = taskTotals(rows, tasks)
  useEffect(() => {
    if (!feedback) return
    const id = setTimeout(() => setFeedback(null), 3500)
    return () => clearTimeout(id)
  }, [feedback])
  async function copy(summary: boolean) {
    try {
      await navigator.clipboard.writeText(summary ? copyTaskSummary(totals) : copyTimeline(rows))
      setFeedback({
        message: summary ? 'Task summary copied to clipboard' : 'Timeline copied to clipboard',
      })
    } catch {
      setFeedback({ message: 'Copy failed. Please try again.', error: true })
    }
  }
  return (
    <div className="panel activity-panel">
      <div className="tab-bar">
        <button
          className={`tab-btn${mode === 'timeline' ? ' active' : ''}`}
          onClick={() => setMode('timeline')}
        >
          Timeline
        </button>
        <button
          className={`tab-btn${mode === 'tasks' ? ' active' : ''}`}
          onClick={() => setMode('tasks')}
        >
          By task
        </button>
      </div>
      <div className="activity-copy" role="group" aria-label="Activity actions">
        <div className="activity-copy-actions">
          <button className="text-action" onClick={() => copy(false)}>
            Copy timeline
          </button>
          <button className="text-action" onClick={() => copy(true)}>
            Copy task summary
          </button>
        </div>
        <button
          className="activity-clear"
          data-tooltip="Clear all activity"
          aria-label="Clear all activity"
          aria-describedby="activity-clear-scope"
          disabled={clearing || sessions.length + delegations.length === 0}
          onClick={async () => {
            if (
              !confirm(
                'Clear all recorded activity? This removes completed Work, Review, and Delegated records from Timeline and By task. Tasks and ongoing activity are kept. Ongoing activity may appear here when it ends. This cannot be undone.',
              )
            )
              return
            setClearing(true)
            try {
              await clearHistory()
              setEditingId(null)
              setFeedback({ message: 'Recorded activity cleared. Ongoing activity is kept.' })
            } catch {
              setFeedback({ message: 'Could not clear activity. Please try again.', error: true })
            } finally {
              setClearing(false)
            }
          }}
        >
          🗑
        </button>
        <div
          className={`activity-feedback${feedback ? ' visible' : ''}${feedback?.error ? ' error' : ''}`}
          role="status"
          aria-atomic="true"
        >
          {feedback && (
            <>
              <span aria-hidden="true">{feedback.error ? '!' : '✓'}</span>
              <span>{feedback.message}</span>
            </>
          )}
        </div>
      </div>
      <p id="activity-clear-scope" className="activity-meta">
        Clear all removes recorded activity in both views. Tasks and ongoing activity are kept.
      </p>
      <p className="activity-meta">
        Personal: {formatDuration(personalTotal(rows))} · Delegated elapsed shown separately
      </p>
      {mode === 'timeline'
        ? rows.map((r, i) => (
            <Fragment key={r.id}>
              {(i === 0 || activityDate(rows[i - 1].startedAt) !== activityDate(r.startedAt)) && (
                <h3 className="activity-date">{activityDate(r.startedAt)}</h3>
              )}
              <div className="activity-row">
                <div className="activity-row-header">
                  <div>{r.taskPath.join(' › ')}</div>
                  {!r.active && (
                    <div className="activity-row-actions">
                      <button
                        data-tooltip="Edit activity"
                        aria-label="Edit activity"
                        onClick={() => setEditingId(editingId === r.id ? null : r.id)}
                      >
                        ✎
                      </button>
                      <button
                        data-tooltip="Delete activity"
                        aria-label="Delete activity"
                        onClick={() => {
                          if (confirm('Delete this activity?')) {
                            if (r.kind === 'delegated') deleteDelegation(r.id)
                            else deleteSession(r.id)
                          }
                        }}
                      >
                        🗑
                      </button>
                    </div>
                  )}
                </div>
                <span className={`activity-badge ${r.kind}`}>
                  {r.kind === 'work' ? 'Work' : r.kind === 'review' ? 'Review' : 'Delegated'}
                </span>
                {r.assignee && <span className="activity-meta"> {r.assignee}</span>}
                <div className="activity-meta">
                  {activityTime(r.startedAt)} –{' '}
                  {r.active
                    ? 'In progress'
                    : `${activityDate(r.endedAt) !== activityDate(r.startedAt) ? activityDate(r.endedAt) + ' ' : ''}${activityTime(r.endedAt)}`}{' '}
                  · {formatDuration(r.endedAt - r.startedAt)}
                </div>
                {editingId === r.id && r.kind !== 'delegated' && (
                  <ActivityEditor
                    activityType="personal"
                    session={sessions.find((session) => session.id === r.id)!}
                    tasks={tasks}
                    onCancel={() => setEditingId(null)}
                    onSave={(session) => {
                      updateSession(session)
                      setEditingId(null)
                    }}
                  />
                )}
                {editingId === r.id && r.kind === 'delegated' && !r.active && (
                  <ActivityEditor
                    activityType="delegated"
                    session={delegations.find((session) => session.id === r.id)!}
                    tasks={tasks}
                    onCancel={() => setEditingId(null)}
                    onSave={(session) => {
                      updateDelegation(session)
                      setEditingId(null)
                    }}
                  />
                )}
              </div>
            </Fragment>
          ))
        : totals
            .filter((t) => !t.ancestors.some((id) => collapsed.has(id)))
            .map((t) => (
              <div
                className="activity-row"
                key={t.id}
                style={{ marginLeft: Math.min(t.ancestors.length, 4) * 10 }}
              >
                <button
                  className="text-action activity-task"
                  aria-expanded={!collapsed.has(t.id)}
                  onClick={() =>
                    setCollapsed((prev) => {
                      const next = new Set(prev)
                      if (next.has(t.id)) next.delete(t.id)
                      else next.add(t.id)
                      return next
                    })
                  }
                >
                  {totals.some((child) => child.ancestors.includes(t.id))
                    ? collapsed.has(t.id)
                      ? '▸ '
                      : '▾ '
                    : ''}
                  {t.path.join(' › ')}
                </button>
                <div className="activity-meta">
                  Personal: {formatDuration(t.rollup)} total · {formatDuration(t.direct)} direct
                </div>
                <div className="activity-meta">
                  Subtasks: {formatDuration(t.subtasks)} · Review: {formatDuration(t.review)}
                </div>
                <div className="activity-meta">Delegated: {formatDuration(t.delegated)}</div>
              </div>
            ))}
      {rows.length === 0 && <p className="activity-meta">No activity recorded yet.</p>}
    </div>
  )
}
