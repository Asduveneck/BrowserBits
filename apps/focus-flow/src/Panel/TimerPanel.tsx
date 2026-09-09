// src/Panel/TimerPanel.tsx
import { useTimer } from '../hooks/useTimer'
import { MODE_COLOR } from '../lib/timerDisplay'
import TimerRing from '../components/TimerRing'
import SessionDots from '../components/SessionDots'
import DurationPicker from '../components/DurationPicker'

interface Props {
  hook: ReturnType<typeof useTimer>
}

export default function TimerPanel({ hook }: Props) {
  const { state, start, pause, reset, skip, setTimer } = hook

  const color = MODE_COLOR[state.mode]
  const workMin = Math.round(state.workDuration / 60)
  const sessionCount = state.longBreakEnabled ? state.longBreakAfter : 5
  const sessionPos = state.sessionsCompleted % sessionCount

  return (
    <div className="panel">
      <TimerRing state={state} />

      <div className="controls">
        <button className="ctrl-btn" onClick={reset} title="Reset">
          ↺
        </button>
        <button
          className="ctrl-btn primary"
          style={{ background: color, borderColor: color }}
          onClick={state.running ? pause : start}
        >
          {state.running ? '⏸' : '▶'}
        </button>
        <button className="ctrl-btn" onClick={skip} title="Skip">
          ⏭
        </button>
      </div>

      <SessionDots
        sessionCount={sessionCount}
        sessionPos={sessionPos}
        sessionsCompleted={state.sessionsCompleted}
        longBreakEnabled={state.longBreakEnabled}
        color={color}
      />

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
    </div>
  )
}
