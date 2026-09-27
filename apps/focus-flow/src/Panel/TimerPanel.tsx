// src/Panel/TimerPanel.tsx
import { DelegationActions } from '../components/DelegationActions'
import { useActivity } from '../hooks/useActivity'
import { useTimer } from '../hooks/useTimer'
import { useHealthyBreaks } from '../hooks/useHealthyBreaks'
import { MODE_COLOR } from '../lib/timerDisplay'
import TimerRing from '../components/TimerRing'
import SessionDots from '../components/SessionDots'
import DurationPicker from '../components/DurationPicker'
import PinnedTaskBanner from '../components/PinnedTaskBanner'
import { BreakSuggestionsBanner } from '../components/BreakSuggestionsBanner'
import type { Task } from '../types'

interface Props {
  hook: ReturnType<typeof useTimer>
  pinnedTask: Task | null
  pinnedTaskLabel: string | null
  pinnedTaskHasChildren: boolean
  onUnpinTask: () => void
  onCompletePinnedTask: () => void
  onAdvancePinnedTask: () => void
  minimized: boolean
}

export default function TimerPanel({
  hook,
  pinnedTask,
  pinnedTaskLabel,
  pinnedTaskHasChildren,
  onUnpinTask,
  onCompletePinnedTask,
  onAdvancePinnedTask,
  minimized,
}: Props) {
  const { now } = useActivity()
  const { settings: healthyBreaks } = useHealthyBreaks()
  const { state, start, pause, reset, skip, setTimer } = hook

  const color = MODE_COLOR[state.mode]
  const workMin = Math.round(state.workDuration / 60)
  const sessionCount = state.longBreakEnabled ? state.longBreakAfter : 5
  const sessionPos = state.sessionsCompleted % sessionCount
  const showBreakSuggestions = healthyBreaks.enabled && state.mode !== 'work'

  return (
    <div className="panel">
      <TimerRing state={state} />

      {showBreakSuggestions ? (
        <BreakSuggestionsBanner suggestions={healthyBreaks.suggestions} />
      ) : pinnedTask ? (
        <PinnedTaskBanner
          delegationAction={
            <DelegationActions key={pinnedTask.id} task={pinnedTask} now={now} timer={state} />
          }
          label={pinnedTaskLabel ?? ''}
          hasChildren={pinnedTaskHasChildren}
          onUnpin={onUnpinTask}
          onComplete={onCompletePinnedTask}
          onAdvance={onAdvancePinnedTask}
        />
      ) : null}

      <div className="controls">
        <button className="ctrl-btn" onClick={reset} data-tooltip="Reset" aria-label="Reset">
          ↺
        </button>
        <button
          className="ctrl-btn primary"
          style={{ background: color, borderColor: color }}
          onClick={state.running ? pause : start}
        >
          {state.running ? '⏸' : '▶'}
        </button>
        <button className="ctrl-btn" onClick={skip} data-tooltip="Skip" aria-label="Skip">
          ⏭
        </button>
      </div>

      <SessionDots
        sessionCount={sessionCount}
        sessionPos={sessionPos}
        sessionsCompleted={state.sessionsCompleted}
        longBreakEnabled={state.longBreakEnabled}
        color={color}
        onReset={() => void setTimer({ sessionsCompleted: 0 })}
      />

      {!minimized && (
        <DurationPicker
          workMin={workMin}
          customDurations={state.customDurations}
          color={color}
          onSelect={(min) => setTimer({ workDuration: min * 60 })}
          onAddCustom={(min) =>
            setTimer({ customDurations: [...state.customDurations, min].sort((a, b) => a - b) })
          }
          onRemoveCustom={(min) =>
            setTimer({ customDurations: state.customDurations.filter((d) => d !== min) })
          }
        />
      )}
    </div>
  )
}
