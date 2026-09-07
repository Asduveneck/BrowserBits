// src/App.tsx
import React, { useState, useEffect } from 'react'
import TimerPanel from './components/TimerPanel'
import TaskPanel from './components/TaskPanel'
import { usePinnedTask } from './hooks/usePinnedTask'
import { useTimer } from './hooks/useTimer'
import { useTasks } from './hooks/useTasks'
import './App.css'

type Tab = 'timer' | 'tasks'

// Detect if we're already running as a detached window
const IS_DETACHED =
  window.location.search.includes('detached') ||
  (window.outerWidth > 0 && !chrome.extension?.getViews({ type: 'popup' }).length)

const MODE_COLOR: Record<string, string> = {
  work: '#e05252',
  short_break: '#52b788',
  long_break: '#4895ef',
}

function fmt(s: number) {
  const m = Math.floor(s / 60)
  const sec = s % 60
  return `${m}:${sec.toString().padStart(2, '0')}`
}

export default function App() {
  const [tab, setTab] = useState<Tab>('timer')
  const [isDetached, setIsDetached] = useState(IS_DETACHED)
  const [showTaskPreview, setShowTaskPreview] = useState(false)
  const { pinnedTask, setPinnedTaskId } = usePinnedTask()
  const timerHook = useTimer()
  const tasksHook = useTasks()

  // On mount, check if a detached window already exists
  useEffect(() => {
    chrome.runtime.sendMessage({ type: 'GET_WINDOW_ID' }, (res) => {
      if (res?.windowId != null) setIsDetached(true)
    })
  }, [])

  function handleDetach() {
    chrome.runtime.sendMessage({ type: 'OPEN_WINDOW' }, () => {
      window.close()
    })
  }

  function handleAttach() {
    window.close()
  }

  const { state } = timerHook
  const color = MODE_COLOR[state.mode]
  const uncheckedTasks = tasksHook.tasks.filter((t) => !t.checked)
  const previewTasks = uncheckedTasks.slice(0, 3)
  const extraCount = uncheckedTasks.length - 3

  return (
    <div className="app">
      <div className="app-header">
        <div className="logo">Focus Flow</div>
        <div className="header-right">
          <div className="tab-bar">
            <button
              className={`tab-btn${tab === 'timer' ? ' active' : ''}`}
              onClick={() => setTab('timer')}
            >
              ⏱ Timer
            </button>
            <button
              className={`tab-btn${tab === 'tasks' ? ' active' : ''}`}
              onClick={() => setTab('tasks')}
            >
              ☑ Tasks
            </button>
          </div>
          <button
            className="detach-btn"
            onClick={isDetached ? handleAttach : handleDetach}
            title={isDetached ? 'Close window' : 'Pop out to window'}
          >
            {isDetached ? '✕' : '⤢'}
          </button>
        </div>
      </div>

      {/* Pinned task banner — shows in timer tab when a task is pinned */}
      {pinnedTask && tab === 'timer' && (
        <div className="pinned-banner">
          <span className="pinned-icon">◎</span>
          <span className="pinned-text">{pinnedTask.text || 'Untitled task'}</span>
          <button className="pinned-clear" onClick={() => setPinnedTaskId(null)} title="Unpin">
            ×
          </button>
        </div>
      )}

      <div className="app-body">
        <div hidden={tab !== 'timer'}>
          <TimerPanel hook={timerHook} />

          {/* Expandable task preview */}
          <div className="task-preview">
            <button className="task-preview-toggle" onClick={() => setShowTaskPreview((v) => !v)}>
              <span>☑ Tasks</span>
              {uncheckedTasks.length > 0 && (
                <span className="task-preview-count">{uncheckedTasks.length} remaining</span>
              )}
              <span className="task-preview-chevron">{showTaskPreview ? '▴' : '▾'}</span>
            </button>
            {showTaskPreview && (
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
                          onClick={() => tasksHook.toggleTask(t.id)}
                          aria-label={t.checked ? 'Uncheck' : 'Check'}
                        >
                          {t.checked && <span className="check-mark">✓</span>}
                        </button>
                        <span className="task-preview-text">{t.text || 'Untitled'}</span>
                      </div>
                    ))}
                    {extraCount > 0 && (
                      <button className="task-preview-more" onClick={() => setTab('tasks')}>
                        + {extraCount} more →
                      </button>
                    )}
                  </>
                )}
              </div>
            )}
          </div>
        </div>

        <div hidden={tab !== 'tasks'}>
          {/* Mini-timer bar — shows when timer is running */}
          {state.running && (
            <div className="mini-timer" style={{ borderColor: `${color}44` }}>
              <span className="mini-timer-dot" style={{ background: color }} />
              <span className="mini-timer-time" style={{ color }}>
                {fmt(state.remaining)}
              </span>
              <span className="mini-timer-mode">
                {state.mode === 'work'
                  ? 'focus'
                  : state.mode === 'short_break'
                    ? 'short break'
                    : 'long break'}
              </span>
              <button
                className="mini-timer-btn"
                onClick={timerHook.pause}
                title="Pause timer"
                style={{ borderColor: `${color}44`, color }}
              >
                ⏸
              </button>
            </div>
          )}
          <TaskPanel
            hook={tasksHook}
            onPinTask={setPinnedTaskId}
            pinnedTaskId={pinnedTask?.id ?? null}
          />
        </div>
      </div>
    </div>
  )
}
