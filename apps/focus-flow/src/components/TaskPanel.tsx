// src/components/TaskPanel.tsx
import React, {
  useState,
  useRef,
  useEffect,
  useCallback,
  type KeyboardEvent,
  type PointerEvent,
} from 'react'
import { useTasks } from '../hooks/useTasks'
import type { Task } from '../types'

interface Props {
  onPinTask: (id: string | null) => void
  pinnedTaskId: string | null
  hook: ReturnType<typeof useTasks>
}

export default function TaskPanel({ onPinTask, pinnedTaskId, hook }: Props) {
  const {
    tasks,
    done,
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
  const listRef = useRef<HTMLDivElement>(null)

  // ── Drag state ─────────────────────────────────────────────────────────────
  const dragState = useRef<{
    id: string
    startY: number
    currentIndex: number
    ghost: HTMLElement | null
    items: HTMLElement[]
  } | null>(null)
  const [draggingId, setDraggingId] = useState<string | null>(null)
  const [dropIndex, setDropIndex] = useState<number | null>(null)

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

  // ── Drag handlers ──────────────────────────────────────────────────────────
  function getItemEls(): HTMLElement[] {
    if (!listRef.current) return []
    return Array.from(listRef.current.querySelectorAll<HTMLElement>('.task-item'))
  }

  function onDragHandlePointerDown(e: PointerEvent<HTMLElement>, id: string) {
    e.preventDefault()
    const items = getItemEls()
    const idx = tasks.findIndex((t) => t.id === id)

    // Create ghost
    const sourceEl = items[idx]
    if (!sourceEl) return
    const rect = sourceEl.getBoundingClientRect()
    const ghost = sourceEl.cloneNode(true) as HTMLElement
    ghost.style.cssText = `
      position: fixed; left: ${rect.left}px; top: ${rect.top}px;
      width: ${rect.width}px; opacity: 0.85; pointer-events: none;
      z-index: 9999; box-shadow: 0 8px 24px rgba(0,0,0,0.4);
      border-radius: 6px; background: var(--surface2);
      border: 1px solid var(--border2);
    `
    document.body.appendChild(ghost)

    dragState.current = { id, startY: e.clientY, currentIndex: idx, ghost, items }
    setDraggingId(id)
    setDropIndex(idx)

    ;(e.target as HTMLElement).setPointerCapture(e.pointerId)
  }

  function onDragPointerMove(e: PointerEvent<HTMLElement>) {
    const ds = dragState.current
    if (!ds || !ds.ghost) return

    const dy = e.clientY - ds.startY
    const rect = ds.items[ds.currentIndex]?.getBoundingClientRect()
    if (rect) {
      ds.ghost.style.top = `${rect.top + dy - (e.clientY - ds.startY - dy + dy)}px`
      // simpler: just follow pointer
      ds.ghost.style.top = `${e.clientY - 16}px`
    }

    // Find drop target
    const items = getItemEls()
    let newIndex = ds.currentIndex
    for (let i = 0; i < items.length; i++) {
      const r = items[i].getBoundingClientRect()
      if (e.clientY < r.top + r.height / 2) {
        newIndex = i
        break
      }
      newIndex = i + 1
    }
    setDropIndex(Math.min(newIndex, tasks.length - 1))
  }

  function onDragPointerUp() {
    const ds = dragState.current
    if (!ds) return
    ds.ghost?.remove()

    const fromIdx = tasks.findIndex((t) => t.id === ds.id)
    if (dropIndex !== null && dropIndex !== fromIdx) {
      reorderTask(ds.id, dropIndex)
    }

    dragState.current = null
    setDraggingId(null)
    setDropIndex(null)
  }

  function handleImport() {
    if (importText.trim()) importMarkdown(importText)
    setImportText('')
    setShowImport(false)
  }

  const total = tasks.length
  const pct = total > 0 ? (done / total) * 100 : 0

  useEffect(() => {
    if (tasks.length === 0 && !showImport) {
      const newId = addTask('', 0)
      setFocusId(newId)
    }
  }, [tasks.length, showImport])

  return (
    <div className="panel">
      <div className="task-header">
        <span className="task-stats">
          <span style={{ color: 'var(--accent-green)' }}>{done}</span>/{total} done
        </span>
        <div className="task-actions">
          <button className="icon-btn" title="Uncheck all" onClick={uncheckAll}>
            ↺
          </button>
          <button
            className="icon-btn"
            title="Import markdown"
            onClick={() => setShowImport((v) => !v)}
            style={showImport ? { color: 'var(--accent)' } : {}}
          >
            ⤓
          </button>
          <button
            className="icon-btn danger"
            title="Clear all"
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
        onPointerMove={
          draggingId
            ? (e) => onDragPointerMove(e as unknown as PointerEvent<HTMLElement>)
            : undefined
        }
        onPointerUp={draggingId ? onDragPointerUp : undefined}
      >
        {tasks.map((task, idx) => {
          const isPinned = task.id === pinnedTaskId
          const isDragging = task.id === draggingId
          const isDropTarget = draggingId && dropIndex === idx && task.id !== draggingId

          return (
            <React.Fragment key={task.id}>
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
                  title="Drag to reorder"
                  onPointerDown={(e) =>
                    onDragHandlePointerDown(e as unknown as PointerEvent<HTMLElement>, task.id)
                  }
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

                <input
                  ref={(el) => {
                    inputRefs.current[task.id] = el
                  }}
                  className="task-input"
                  type="text"
                  value={task.text}
                  placeholder="Task…"
                  onChange={(e) => updateTask(task.id, { text: e.target.value })}
                  onKeyDown={(e) => handleKeyDown(e, task)}
                  onFocus={() => setFocusId(task.id)}
                />

                {/* Pin button — only visible on hover */}
                {!task.checked && (
                  <button
                    className={`pin-btn${isPinned ? ' active' : ''}`}
                    title={isPinned ? 'Unpin from timer' : 'Pin to timer'}
                    onClick={() => onPinTask(isPinned ? null : task.id)}
                  >
                    ◎
                  </button>
                )}
              </div>
            </React.Fragment>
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
