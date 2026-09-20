import { useState, type FormEvent } from 'react'
import { taskSnapshot } from '../lib/activity'
import type { ActivityKind, DelegationSession, Task, WorkSession } from '../types'

interface SharedProps {
  tasks: Task[]
  onCancel: () => void
}

type Props = SharedProps &
  (
    | {
        activityType: 'personal'
        session: WorkSession
        onSave: (session: WorkSession) => void
      }
    | {
        activityType: 'delegated'
        session: DelegationSession
        onSave: (session: DelegationSession) => void
      }
  )

function datetimeValue(timestamp: number): string {
  const date = new Date(timestamp)
  const local = new Date(timestamp - date.getTimezoneOffset() * 60_000)
  return local.toISOString().slice(0, 19)
}

export function ActivityEditor(props: Props) {
  const { session, tasks, onCancel } = props
  const [taskId, setTaskId] = useState(session.taskId)
  const [kind, setKind] = useState<ActivityKind>(
    props.activityType === 'personal' ? props.session.kind : 'work',
  )
  const [assignee, setAssignee] = useState(
    props.activityType === 'delegated' ? props.session.assignee : '',
  )
  const [startedAt, setStartedAt] = useState(datetimeValue(session.startedAt))
  const [endedAt, setEndedAt] = useState(datetimeValue(session.endedAt))
  const [error, setError] = useState('')
  const taskStillExists = tasks.some((task) => task.id === session.taskId)

  function submit(event: FormEvent) {
    event.preventDefault()
    const start = new Date(startedAt).getTime()
    const end = new Date(endedAt).getTime()
    if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) {
      setError('End must be at or after start.')
      return
    }

    const snapshot =
      taskId === session.taskId && !taskStillExists
        ? {
            taskLabel: session.taskLabel,
            taskPath: session.taskPath,
            ancestorTaskIds: session.ancestorTaskIds,
          }
        : taskSnapshot(tasks, taskId)

    if (props.activityType === 'delegated') {
      props.onSave({
        ...props.session,
        ...snapshot,
        taskId,
        assignee: assignee.trim() || 'AI',
        startedAt: start,
        endedAt: end,
      })
    } else {
      props.onSave({ ...props.session, ...snapshot, taskId, kind, startedAt: start, endedAt: end })
    }
  }

  return (
    <form className="activity-editor" onSubmit={submit}>
      <label>
        Task
        <select value={taskId} onChange={(event) => setTaskId(event.target.value)}>
          {!taskStillExists && (
            <option value={session.taskId}>{session.taskPath.join(' › ')}</option>
          )}
          {tasks.map((task) => (
            <option key={task.id} value={task.id}>
              {taskSnapshot(tasks, task.id).taskPath.join(' › ')}
            </option>
          ))}
        </select>
      </label>
      {props.activityType === 'delegated' ? (
        <label>
          Assignee
          <input value={assignee} onChange={(event) => setAssignee(event.target.value)} />
        </label>
      ) : (
        <label>
          Activity
          <select value={kind} onChange={(event) => setKind(event.target.value as ActivityKind)}>
            <option value="work">Work</option>
            <option value="review">Review</option>
          </select>
        </label>
      )}
      <label>
        Start
        <input
          type="datetime-local"
          step="1"
          value={startedAt}
          onChange={(event) => setStartedAt(event.target.value)}
        />
      </label>
      <label>
        End
        <input
          type="datetime-local"
          step="1"
          value={endedAt}
          onChange={(event) => setEndedAt(event.target.value)}
        />
      </label>
      {error && <span className="activity-editor-error">{error}</span>}
      <div className="activity-editor-actions">
        <button type="submit" className="text-action">
          Save
        </button>
        <button type="button" className="text-action" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  )
}
