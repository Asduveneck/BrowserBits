// src/Panel/TaskPanel.tsx
import { Fragment, useState, useRef, useEffect, useCallback, type KeyboardEvent } from 'react'
import { useTasks } from '../hooks/useTasks'
import { useTaskDragReorder } from '../hooks/useTaskDragReorder'
import { DelegationActions } from '../components/DelegationActions'
import { useActivity } from '../hooks/useActivity'
import type { Task, TimerState } from '../types'
import { taskProgress } from '../lib/taskTree'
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

  const handleKeyDown = useCallback(
    (e: KeyboardEvent<HTMLInputElement>, task: Task) => {
      const idx = tasks.findIndex((t) => t.id === task.id)

      if (e.key === 'Enter') {
        e.preventDefault()
        const newId = addTask('', task.depth, task.id)
        setFocusId(newId)
      }
      if (e.key === 'Tab') {
        e.preventDefault()
        if (e.shiftKey) outdentTask(task.id)
        else indentTask(task.id)
        setFocusId(task.id)
      }
      if (e.key === 'Backspace' && task.text === '') {
        e.preventDefault()
        if (tasks.length === 1) return
        const prevId = idx > 0 ? tasks[idx - 1].id : null
        deleteTask(task.id)
        if (prevId) setFocusId(prevId)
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
    [tasks, addTask, deleteTask, indentTask, outdentTask],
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
            data-tooltip="Clear all"
            aria-label="Clear all"
            onClick={() => {
              if (confirm('Clear all tasks?')) clearAll()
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
      >
        {tasks.map((task, idx) => {
          const isPinned = task.id === pinnedTaskId
          const isDragging = task.id === draggingId
          const isDropTarget = draggingId && dropIndex === idx && task.id !== draggingId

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
                <span
                  className="drag-handle"
                  data-tooltip="Drag to reorder"
                  onPointerDown={(e) => onDragHandlePointerDown(e, task.id)}
                >
                  ⠿
                </span>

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
                  onChange={(e) => updateTask(task.id, { text: e.target.value })}
                  onKeyDown={(e) => handleKeyDown(e, task)}
                  onFocus={() => setFocusId(task.id)}
                />

                <DelegationActions task={task} now={now} timer={timer} />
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
      </div>

      <div className="task-hints">
        <span>Enter = new</span>
        <span>Tab = indent</span>
        <span>⠿ drag to reorder</span>
        <span>◎ pin to timer</span>
      </div>
    </div>
  )
}
