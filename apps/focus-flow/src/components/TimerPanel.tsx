// src/components/TimerPanel.tsx
import React, { useState } from 'react'
import { useTimer } from '../hooks/useTimer'
import type { TimerMode } from '../types'

interface Props {
  hook: ReturnType<typeof useTimer>
}

const DEFAULT_DURATIONS = [15, 20, 25, 30, 45]
const CIRCUMFERENCE = 2 * Math.PI * 88 // r=88

function fmt(s: number) {
  const m = Math.floor(s / 60)
  const sec = s % 60
  return `${m}:${sec.toString().padStart(2, '0')}`
}

const MODE_LABEL: Record<TimerMode, string> = {
  work: 'FOCUS',
  short_break: 'SHORT BREAK',
  long_break: 'LONG BREAK',
}
const MODE_COLOR: Record<TimerMode, string> = {
  work: '#e05252',
  short_break: '#52b788',
  long_break: '#4895ef',
}

export default function TimerPanel({ hook }: Props) {
  const { state, start, pause, reset, skip, setTimer } = hook
  const [showAddInput, setShowAddInput] = useState(false)
  const [customVal, setCustomVal] = useState('')

  const pct = state.total > 0 ? state.remaining / state.total : 1
  const offset = CIRCUMFERENCE * (1 - pct)
  const color = MODE_COLOR[state.mode]
  const workMin = Math.round(state.workDuration / 60)
  const allDurations = [...DEFAULT_DURATIONS, ...state.customDurations].sort((a, b) => a - b)

  function selectDuration(min: number) {
    setTimer({ workDuration: min * 60 })
  }

  function removeCustom(min: number) {
    setTimer({ customDurations: state.customDurations.filter((d) => d !== min) })
  }

  function addCustom() {
    const val = parseInt(customVal)
    if (!val || val < 1 || val > 120) return
    if (DEFAULT_DURATIONS.includes(val) || state.customDurations.includes(val)) return
    setTimer({ customDurations: [...state.customDurations, val].sort((a, b) => a - b) })
    setCustomVal('')
    setShowAddInput(false)
  }

  const sessionCount = state.longBreakEnabled ? state.longBreakAfter : 5
  const sessionPos = state.sessionsCompleted % sessionCount

  return (
    <div className="panel">
      {/* Mode tabs */}
      <div className="mode-tabs">
        {(['work', 'short_break', 'long_break'] as TimerMode[]).map((m) => (
          <button
            key={m}
            className={`mode-tab${state.mode === m ? ' active' : ''} ${m}`}
            onClick={() => {
              const dur =
                m === 'work'
                  ? state.workDuration
                  : m === 'short_break'
                    ? state.shortBreakDuration
                    : state.longBreakDuration
              setTimer({ mode: m, remaining: dur, total: dur, running: false })
            }}
          >
            {m === 'work' ? 'Focus' : m === 'short_break' ? 'Short' : 'Long'}
          </button>
        ))}
      </div>

      {/* Ring */}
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
          <div className="timer-digits" style={{ color: state.running ? color : 'var(--text)' }}>
            {fmt(state.remaining)}
          </div>
          <div className="timer-mode-lbl">{MODE_LABEL[state.mode]}</div>
        </div>
      </div>

      {/* Controls */}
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

      {/* Session dots */}
      <div className="session-row">
        <span className="session-label">Sessions</span>
        <div className="session-dots">
          {Array.from({ length: sessionCount }).map((_, i) => (
            <div
              key={i}
              className={`session-dot${i < sessionPos ? ' done' : ''}${i === sessionCount - 1 && state.longBreakEnabled ? ' long-marker' : ''}`}
              style={i < sessionPos ? { background: color, borderColor: color } : {}}
            />
          ))}
        </div>
        <span className="session-label">{state.sessionsCompleted} done</span>
      </div>

      {/* Duration picker */}
      <div className="section">
        <div className="section-lbl">Focus Duration</div>
        <div className="chips">
          {allDurations.map((min) => {
            const isCustom = !DEFAULT_DURATIONS.includes(min)
            return (
              <button
                key={min}
                className={`chip${min === workMin ? ' selected' : ''}${isCustom ? ' removable' : ''}`}
                onClick={() => selectDuration(min)}
                style={min === workMin ? { borderColor: color, color } : {}}
              >
                {min}m
                {isCustom && (
                  <span
                    className="chip-rm"
                    onClick={(e) => {
                      e.stopPropagation()
                      removeCustom(min)
                    }}
                  >
                    ×
                  </span>
                )}
              </button>
            )
          })}
          {showAddInput ? (
            <span className="chip-input-wrap">
              <input
                className="chip-input"
                type="number"
                value={customVal}
                min={1}
                max={120}
                placeholder="min"
                autoFocus
                onChange={(e) => setCustomVal(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') addCustom()
                  if (e.key === 'Escape') {
                    setShowAddInput(false)
                    setCustomVal('')
                  }
                }}
              />
              <button className="chip add-btn" onClick={addCustom}>
                +
              </button>
              <button
                className="chip add-btn"
                onClick={() => {
                  setShowAddInput(false)
                  setCustomVal('')
                }}
              >
                ✕
              </button>
            </span>
          ) : (
            <button className="chip dashed" onClick={() => setShowAddInput(true)}>
              + custom
            </button>
          )}
        </div>
      </div>

      {/* Long break toggle */}
      <div className="long-break-row">
        <div>
          <div className="toggle-lbl">Long break</div>
          <div className="toggle-sub">
            after {state.longBreakAfter} sessions · {Math.round(state.longBreakDuration / 60)} min
          </div>
        </div>
        <div className="toggle-right">
          <select
            className="sel"
            value={state.longBreakAfter}
            onChange={(e) => setTimer({ longBreakAfter: parseInt(e.target.value) })}
            disabled={!state.longBreakEnabled}
          >
            {[3, 4, 5, 6, 7].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
          <div
            className={`toggle-sw${state.longBreakEnabled ? ' on' : ''}`}
            onClick={() => setTimer({ longBreakEnabled: !state.longBreakEnabled })}
          />
        </div>
      </div>
    </div>
  )
}
