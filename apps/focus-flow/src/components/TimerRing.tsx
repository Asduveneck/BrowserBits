// src/components/TimerRing.tsx
import { fmt } from '../lib/format'
import { MODE_COLOR, MODE_LABEL } from '../lib/timerDisplay'
import type { TimerState } from '../types'

const CIRCUMFERENCE = 2 * Math.PI * 88 // r=88

interface Props {
  state: TimerState
}

export default function TimerRing({ state }: Props) {
  const isOvertime = state.remaining < 0
  const pct = state.total > 0 ? Math.max(0, state.remaining / state.total) : 1
  const offset = CIRCUMFERENCE * (1 - pct)
  const color = MODE_COLOR[state.mode]

  return (
    <div className="ring-wrap">
      <svg className="ring-svg" viewBox="0 0 200 200">
        <circle className="ring-bg" cx="100" cy="100" r="88" />
        <circle
          className="ring-fg"
          cx="100"
          cy="100"
          r="88"
          style={{
            stroke: color,
            strokeDasharray: CIRCUMFERENCE,
            strokeDashoffset: offset,
          }}
        />
      </svg>
      <div className="ring-center">
        <div
          className="timer-digits"
          style={{ color: isOvertime ? color : state.running ? color : 'var(--text)' }}
        >
          {fmt(state.remaining)}
        </div>
        <div className="timer-mode-lbl">{isOvertime ? 'OVERTIME' : MODE_LABEL[state.mode]}</div>
      </div>
    </div>
  )
}
