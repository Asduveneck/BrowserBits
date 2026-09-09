// src/components/TaskPreview.tsx
import { useState } from 'react'
import type { Task } from '../types'

interface Props {
  tasks: Task[]
  onToggleTask: (id: string) => void
  onShowAll: () => void
}

export default function TaskPreview({ tasks, onToggleTask, onShowAll }: Props) {
  const [expanded, setExpanded] = useState(false)

  const uncheckedTasks = tasks.filter((t) => !t.checked)
  const previewTasks = uncheckedTasks.slice(0, 3)
  const extraCount = uncheckedTasks.length - 3

  return (
    <div className="task-preview">
      <button className="task-preview-toggle" onClick={() => setExpanded((v) => !v)}>
        <span>☑ Tasks</span>
        {uncheckedTasks.length > 0 && (
          <span className="task-preview-count">{uncheckedTasks.length} remaining</span>
        )}
        <span className="task-preview-chevron">{expanded ? '▴' : '▾'}</span>
      </button>
      {expanded && (
        <div className="task-preview-list">
          {previewTasks.length === 0 ? (
            <div className="task-preview-empty">No tasks yet</div>
          ) : (
            <>
              {previewTasks.map((t) => (
                <div
                  key={t.id}
                  className={`task-preview-item${t.checked ? ' checked' : ''}`}
                  style={{ paddingLeft: `${12 + t.depth * 18}px` }}
                >
                  <button
                    className="task-check"
                    onClick={() => onToggleTask(t.id)}
                    aria-label={t.checked ? 'Uncheck' : 'Check'}
                  >
                    {t.checked && <span className="check-mark">✓</span>}
                  </button>
                  <span className="task-preview-text">{t.text || 'Untitled'}</span>
                </div>
              ))}
              {extraCount > 0 && (
                <button className="task-preview-more" onClick={onShowAll}>
                  + {extraCount} more →
                </button>
              )}
            </>
          )}
        </div>
      )}
    </div>
  )
}
