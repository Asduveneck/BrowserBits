import { Icon } from './Icon'
import { useState } from 'react'
import type { Task, TimerState, BgMessage } from '../types'
import { formatDuration } from '../lib/workSessions'
export function DelegationActions({
  task,
  now,
  timer,
}: {
  task: Task
  now: number
  timer: TimerState
}) {
  const [expanded, setExpanded] = useState(false)
  const [assignee, setAssignee] = useState('AI')
  const [error, setError] = useState('')
  const send = async (message: BgMessage) => {
    try {
      await chrome.runtime.sendMessage(message)
      setError('')
      setExpanded(false)
    } catch {
      setError('Could not save. Try again.')
    }
  }
  if (task.checked) return null
  return (
    <div
      className="delegation-controls"
      onKeyDown={(e) => {
        if (e.key === 'Escape') setExpanded(false)
      }}
    >
      {task.delegation ? (
        <>
          <button
            className="delegate-icon delegated-status"
            data-tooltip={`Delegated to ${task.delegation.assignee} · ${formatDuration(now - task.delegation.startedAt)} — Check status`}
            aria-label="Check status"
            aria-expanded={expanded}
            onClick={() => setExpanded(!expanded)}
          >
            <Icon name="delegate" /> <span>{formatDuration(now - task.delegation.startedAt)}</span>
          </button>
          {expanded && (
            <div className="delegation-detail">
              <span>
                Delegated to {task.delegation.assignee} ·{' '}
                {formatDuration(now - task.delegation.startedAt)}
              </span>
              <button
                className="text-action"
                onClick={() =>
                  send({ type: 'START_REVIEW', taskId: task.id, startFocus: timer.mode !== 'work' })
                }
              >
                {timer.mode !== 'work' ? 'Switch to Focus & start review' : 'Start review'}
              </button>
              {!timer.running && timer.mode === 'work' && (
                <span>Review time begins when you start the timer.</span>
              )}
              <button
                className="text-action"
                onClick={() => send({ type: 'END_DELEGATION', taskId: task.id })}
              >
                Complete delegation
              </button>
              <button
                className="text-action"
                onClick={() => send({ type: 'END_DELEGATION', taskId: task.id, resume: true })}
              >
                Resume ownership
              </button>
            </div>
          )}
        </>
      ) : (
        <>
          <button
            className="delegate-icon"
            data-tooltip="Delegate task"
            aria-label="Delegate task"
            aria-expanded={expanded}
            onClick={() => setExpanded(!expanded)}
          >
            <Icon name="delegate" />
          </button>
          {expanded && (
            <form
              className="delegation-detail"
              onSubmit={(e) => {
                e.preventDefault()
                void send({ type: 'DELEGATE', taskId: task.id, assignee })
              }}
            >
              <input
                aria-label="Assignee"
                placeholder="AI"
                value={assignee}
                onChange={(e) => setAssignee(e.target.value)}
              />
              <button className="text-action" type="submit">
                Delegate task
              </button>
              <button className="text-action" type="button" onClick={() => setExpanded(false)}>
                Cancel
              </button>
            </form>
          )}
        </>
      )}
      {error && <span role="status">{error}</span>}
    </div>
  )
}
