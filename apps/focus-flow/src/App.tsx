// src/App.tsx
import { useState } from 'react'
import TimerPanel from './Panel/TimerPanel'
import TaskPanel from './Panel/TaskPanel'
import ParkingListPanel from './Panel/ParkingListPanel'
import SettingsPanel from './Panel/SettingsPanel'
import TaskPreview from './components/TaskPreview'
import MiniTimerBar from './components/MiniTimerBar'
import { usePinnedTask } from './hooks/usePinnedTask'
import { useTimer } from './hooks/useTimer'
import { useTasks } from './hooks/useTasks'
import { useDetachedWindow } from './hooks/useDetachedWindow'
import { useMinimizeFocusSetting } from './hooks/useMinimizeFocusSetting'
import { shouldMinimizeFocusUI } from './lib/focusUi'
import { ActivityPanel } from './Panel/ActivityPanel'
import { useActivity } from './hooks/useActivity'
import './App.css'

type Tab = 'activity' | 'timer' | 'tasks' | 'parking' | 'settings'

export default function App() {
  const { review } = useActivity()
  const [tab, setTab] = useState<Tab>('timer')
  const { isDetached, detach, attach } = useDetachedWindow()
  const {
    pinnedTask,
    pinnedTaskLabel,
    pinnedTaskHasChildren,
    setPinnedTaskId,
    advanceToNextTask,
    advanceBehavior,
    setAdvanceBehavior,
  } = usePinnedTask()
  const timerHook = useTimer()
  const tasksHook = useTasks()
  const { minimizeInFocus, setMinimizeInFocus } = useMinimizeFocusSetting()

  const { state } = timerHook
  const minimized = shouldMinimizeFocusUI(minimizeInFocus, state)

  return (
    <div className="app">
      <div className="app-header">
        <div className="logo">Focus Flow</div>
        <button
          className="detach-btn"
          onClick={isDetached ? attach : detach}
          title={isDetached ? 'Close window' : 'Pop out to window'}
        >
          {isDetached ? '✕' : '⤢'}
        </button>
      </div>

      <div className="tab-bar-row">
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
          <button
            className={`tab-btn${tab === 'activity' ? ' active' : ''}`}
            onClick={() => setTab('activity')}
          >
            Activity
          </button>
          {isDetached && (
            <>
              <button
                className={`tab-btn${tab === 'parking' ? ' active' : ''}`}
                onClick={() => setTab('parking')}
              >
                🅿 Parking
              </button>
              <button
                className={`tab-btn${tab === 'settings' ? ' active' : ''}`}
                onClick={() => setTab('settings')}
              >
                ⚙ Settings
              </button>
            </>
          )}
        </div>
      </div>

      <div className="app-body">
        {review && (
          <div className="review-banner">
            <span>{state.running && state.mode === 'work' ? 'Reviewing' : 'Review selected'}</span>
            <button
              className="text-action"
              onClick={() => chrome.runtime.sendMessage({ type: 'END_REVIEW' })}
            >
              {review.returnTaskId
                ? `Return to: ${tasksHook.tasks.find((t) => t.id === review.returnTaskId)?.text || 'previous task'}`
                : 'End review'}
            </button>
          </div>
        )}
        {tab === 'activity' && <ActivityPanel tasks={tasksHook.tasks} />}
        <div hidden={tab !== 'timer'}>
          <TimerPanel
            hook={timerHook}
            pinnedTask={pinnedTask}
            pinnedTaskLabel={pinnedTaskLabel}
            pinnedTaskHasChildren={pinnedTaskHasChildren}
            onUnpinTask={() => setPinnedTaskId(null)}
            onCompletePinnedTask={() => pinnedTask && tasksHook.toggleTask(pinnedTask.id)}
            onAdvancePinnedTask={advanceToNextTask}
            minimized={minimized}
          />
          {!minimized && (
            <TaskPreview
              tasks={tasksHook.tasks}
              onToggleTask={tasksHook.toggleTask}
              onShowAll={() => setTab('tasks')}
            />
          )}
        </div>

        <div hidden={tab !== 'tasks'}>
          {state.running && <MiniTimerBar state={state} onPause={timerHook.pause} />}
          <TaskPanel
            timer={state}
            hook={tasksHook}
            onPinTask={setPinnedTaskId}
            pinnedTaskId={pinnedTask?.id ?? null}
          />
        </div>

        {isDetached && (
          <>
            <div hidden={tab !== 'parking'}>
              <ParkingListPanel />
            </div>
            <div hidden={tab !== 'settings'}>
              <SettingsPanel
                hook={timerHook}
                advanceBehavior={advanceBehavior}
                setAdvanceBehavior={setAdvanceBehavior}
                minimizeInFocus={minimizeInFocus}
                setMinimizeInFocus={setMinimizeInFocus}
              />
            </div>
          </>
        )}
      </div>
    </div>
  )
}
