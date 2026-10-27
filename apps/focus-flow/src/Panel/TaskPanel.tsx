// src/Panel/TaskPanel.tsx
import { Fragment, useState, useRef, useEffect, useCallback, type KeyboardEvent } from 'react'
import { useTasks } from '../hooks/useTasks'
import { useTaskDragReorder } from '../hooks/useTaskDragReorder'
import { DelegationActions } from '../components/DelegationActions'
import { useActivity } from '../hooks/useActivity'
import type { Task, TimerState } from '../types'
import { siblingIndices, subtreeEnd, taskProgress } from '../lib/taskTree'
import { ListTextInput } from '../components/ListTextInput'

interface Props {
  timer: TimerState
  onPinTask: (id: string | null) => void
  pinnedTaskId: string | null
  hook: ReturnType<typeof useTasks>
}

export default function TaskPanel({ onPinTask, pinnedTaskId, hook, timer }: Props) {
  const { now } = useActivity()
  const {
    tasks,
    loaded,
    addTask,
    updateTask,
    deleteTask,
    toggleTask,
    indentTask,
    outdentTask,
    reorderTask,
    importMarkdown,
    uncheckAll,
    clearAll,
  } = hook

  const [movement, setMovement] = useState('')
  const [focusId, setFocusId] = useState<string | null>(null)
  const [showImport, setShowImport] = useState(false)
  const [importText, setImportText] = useState('')
  const inputRefs = useRef<Record<string, HTMLInputElement | null>>({})

  const {
    listRef,
    draggingId,
    dropIndex,
    onDragHandlePointerDown,
    onDragPointerMove,
    onDragPointerUp,
    onDragPointerCancel,
  } = useTaskDragReorder(tasks, reorderTask)

  // Focus when focusId changes
  useEffect(() => {
    if (focusId && inputRefs.current[focusId]) {
      const el = inputRefs.current[focusId]
      el?.focus()
      const len = el?.value.length ?? 0
      el?.setSelectionRange(len, len)
    }
  }, [focusId])

  const requestDeleteTask = useCallback(
    (task: Task, emptyShortcut = false) => {
      const index = tasks.findIndex((t) => t.id === task.id)
      if (index === -1) return
      const end = subtreeEnd(tasks, index)
      const children = end - index - 1
      if (
        (!emptyShortcut || children > 0) &&
        !confirm(
          `Delete “${task.text || 'Untitled task'}”${children ? ` and ${children} subtask${children === 1 ? '' : 's'}` : ''}? Recorded activity is kept. Ongoing activity for deleted tasks will be saved and ended.`,
        )
      )
        return
      const nextId = tasks[end]?.id ?? tasks[index - 1]?.id
      deleteTask(task.id)
      if (nextId) {
        setFocusId(nextId)
        requestAnimationFrame(() => inputRefs.current[nextId]?.focus())
      }
    },
    [tasks, deleteTask],
  )

  const handleKeyDown = useCallback(
    (e: KeyboardEvent<HTMLInputElement>, task: Task) => {
      const idx = tasks.findIndex((t) => t.id === task.id)

      if (e.key === 'Enter') {
        e.preventDefault()
        const newId = addTask('', task.depth, task.id)
        setFocusId(newId)
      }
      if (e.altKey && e.shiftKey && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
        e.preventDefault()
        if (e.key === 'ArrowLeft') outdentTask(task.id)
        else indentTask(task.id)
        setFocusId(task.id)
      }
      if (e.key === 'Backspace' && task.text === '') {
        e.preventDefault()
        if (tasks.length === 1) return
        requestDeleteTask(task, true)
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault()
        if (idx > 0) setFocusId(tasks[idx - 1].id)
      }
      if (e.key === 'ArrowDown') {
        e.preventDefault()
        if (idx < tasks.length - 1) setFocusId(tasks[idx + 1].id)
      }
    },
    [tasks, addTask, requestDeleteTask, indentTask, outdentTask],
  )

  function handleImport() {
    if (importText.trim()) importMarkdown(importText)
    setImportText('')
    setShowImport(false)
  }

  const { done, total } = taskProgress(tasks)
  const pct = total > 0 ? (done / total) * 100 : 0

  useEffect(() => {
    if (loaded && tasks.length === 0 && !showImport) {
      const newId = addTask('', 0)
      setFocusId(newId)
    }
  }, [loaded, tasks.length, showImport, addTask])

  return (
    <div className="panel">
      <div className="task-header">
        <span className="task-stats">
          <span style={{ color: 'var(--accent-green)' }}>{done}</span>/{total} done
        </span>
        <div className="task-actions">
          <button
            className="icon-btn"
            data-tooltip="Uncheck all"
            aria-label="Uncheck all"
            onClick={uncheckAll}
          >
            ↺
          </button>
          <button
            className="icon-btn"
            data-tooltip="Import markdown"
            aria-label="Import markdown"
            onClick={() => setShowImport((v) => !v)}
            style={showImport ? { color: 'var(--accent)' } : {}}
          >
            ⤓
          </button>
          <button
            className="icon-btn danger"
            data-tooltip="Clear all tasks"
            aria-label="Clear all tasks"
            onClick={() => {
              if (
                confirm(
                  'Clear all tasks? Recorded activity is kept. Ongoing activity for deleted tasks will be saved and ended.',
                )
              )
                clearAll()
            }}
          >
            🗑
          </button>
        </div>
      </div>

      <div className="progress-wrap">
        <div className="progress-bar" style={{ width: `${pct}%` }} />
      </div>

      {showImport && (
        <div className="import-panel">
          <div className="import-lbl">Paste markdown checklist</div>
          <textarea
            className="import-area"
            placeholder={`- [ ] Task one\n  - [ ] Nested task\n- [x] Done task`}
            value={importText}
            onChange={(e) => setImportText(e.target.value)}
            rows={5}
            autoFocus
          />
          <div className="import-actions">
            <button className="import-btn primary" onClick={handleImport}>
              Import (replaces list)
            </button>
            <button
              className="import-btn"
              onClick={() => {
                setShowImport(false)
                setImportText('')
              }}
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      <div
        className="task-list"
        ref={listRef}
        onPointerMove={draggingId ? onDragPointerMove : undefined}
        onPointerUp={draggingId ? onDragPointerUp : undefined}
        onPointerCancel={draggingId ? onDragPointerCancel : undefined}
      >
        {tasks.map((task, idx) => {
          const isPinned = task.id === pinnedTaskId
          const isDragging = task.id === draggingId
          const from = tasks.findIndex((t) => t.id === draggingId)
          const marker =
            dropIndex !== null && dropIndex > from ? subtreeEnd(tasks, dropIndex) : dropIndex
          const isDropTarget = draggingId && marker === idx && dropIndex !== from

          return (
            <Fragment key={task.id}>
              {isDropTarget && <div className="drop-line" />}
              <div
                className={[
                  'task-item',
                  task.checked ? 'checked' : '',
                  isDragging ? 'dragging' : '',
                  isPinned ? 'pinned' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
                style={{ paddingLeft: `${10 + task.depth * 18}px` }}
              >
                {Array.from({ length: task.depth }).map((_, i) => (
                  <div key={i} className="depth-bar" style={{ left: `${10 + i * 18 + 7}px` }} />
                ))}

                {/* Drag handle */}
                <button
                  className="drag-handle"
                  aria-label={`Reorder ${task.text || 'Untitled task'}`}
                  aria-describedby="reorder-instructions"
                  data-tooltip="Reorder task and subtasks"
                  onPointerDown={(e) => onDragHandlePointerDown(e, task.id)}
                  onKeyDown={(e) => {
                    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return
                    e.preventDefault()
                    const siblings = siblingIndices(tasks, task.id)
                    const position = siblings.indexOf(idx)
                    const next = position + (e.key === 'ArrowUp' ? -1 : 1)
                    if (next < 0 || next >= siblings.length) {
                      setMovement(
                        `${task.text || 'Untitled task'} is already ${next < 0 ? 'first' : 'last'} among siblings.`,
                      )
                      return
                    }
                    reorderTask(task.id, siblings[next])
                    setMovement(
                      `${task.text || 'Untitled task'} moved to position ${next + 1} of ${siblings.length} among siblings, with its subtasks.`,
                    )
                    const handle = e.currentTarget
                    requestAnimationFrame(() => {
                      handle.focus()
                      handle.scrollIntoView({ block: 'nearest' })
                    })
                  }}
                >
                  ⠿
                </button>

                <button
                  className="task-check"
                  onClick={() => toggleTask(task.id)}
                  aria-label={task.checked ? 'Uncheck' : 'Check'}
                >
                  {task.checked && <span className="check-mark">✓</span>}
                </button>

                <ListTextInput
                  ref={(el) => {
                    inputRefs.current[task.id] = el
                  }}
                  value={task.text}
                  placeholder="Task…"
                  aria-label="Task name"
                  aria-describedby="task-input-instructions"
                  onChange={(e) => updateTask(task.id, { text: e.target.value })}
                  onKeyDown={(e) => handleKeyDown(e, task)}
                  onFocus={() => setFocusId(task.id)}
                />

                <DelegationActions task={task} now={now} timer={timer} />
                <button
                  className="task-delete"
                  data-tooltip="Delete task and subtasks"
                  aria-label={`Delete ${task.text || 'Untitled task'} and its subtasks`}
                  onClick={() => requestDeleteTask(task)}
                >
                  🗑
                </button>
                {/* Pin button — only visible on hover */}
                {!task.checked && (
                  <button
                    className={`pin-btn${isPinned ? ' active' : ''}`}
                    data-tooltip={isPinned ? 'Unpin from timer' : 'Pin to timer'}
                    aria-label={isPinned ? 'Unpin from timer' : 'Pin to timer'}
                    onClick={() => onPinTask(isPinned ? null : task.id)}
                  >
                    ◎
                  </button>
                )}
              </div>
            </Fragment>
          )
        })}
        {draggingId &&
          dropIndex !== null &&
          dropIndex > tasks.findIndex((t) => t.id === draggingId) &&
          subtreeEnd(tasks, dropIndex) === tasks.length && <div className="drop-line" />}
      </div>

      <p id="task-input-instructions" className="sr-only">
        Enter adds a task. Alt+Shift+Right indents; Alt+Shift+Left outdents. Tab and Shift+Tab
        navigate controls.
      </p>
      <p id="reorder-instructions" className="sr-only">
        On a reorder handle, use Up and Down arrows to move the task and its subtasks among
        siblings.
      </p>
      <span role="status" className="sr-only">
        {movement}
      </span>
      <div className="task-hints">
        <span>Enter = new</span>
        <span>Alt+Shift+←/→ = outdent/indent</span>
        <span>⠿ drag or focus + ↑/↓ to reorder</span>
        <span>◎ pin to timer</span>
      </div>
    </div>
  )
}
