// src/components/MiniTimerBar.tsx
import { fmt } from '../lib/format'
import { MODE_COLOR, MODE_LABEL } from '../lib/timerDisplay'
import type { TimerState } from '../types'

interface Props {
  state: TimerState
  onPause: () => void
}

export default function MiniTimerBar({ state, onPause }: Props) {
  const color = MODE_COLOR[state.mode]

  return (
    <div className="mini-timer" style={{ borderColor: `${color}44` }}>
      <span className="mini-timer-dot" style={{ background: color }} />
      <span className="mini-timer-time" style={{ color }}>
        {fmt(state.remaining)}
      </span>
      <span className="mini-timer-mode">{MODE_LABEL[state.mode].toLowerCase()}</span>
      <button
        className="mini-timer-btn"
        onClick={onPause}
        data-tooltip="Pause timer"
        aria-label="Pause timer"
        style={{ borderColor: `${color}44`, color }}
      >
        ⏸
      </button>
    </div>
  )
}
