// src/components/DurationPicker.tsx
import { useState } from 'react'

const DEFAULT_DURATIONS = [15, 20, 25, 30, 45]

interface Props {
  workMin: number
  customDurations: number[]
  color: string
  onSelect: (min: number) => void
  onAddCustom: (min: number) => void
  onRemoveCustom: (min: number) => void
}

export default function DurationPicker({
  workMin,
  customDurations,
  color,
  onSelect,
  onAddCustom,
  onRemoveCustom,
}: Props) {
  const [showAddInput, setShowAddInput] = useState(false)
  const [customVal, setCustomVal] = useState('')

  const allDurations = [...DEFAULT_DURATIONS, ...customDurations].sort((a, b) => a - b)

  function submitCustom() {
    const val = parseInt(customVal)
    if (!val || val < 1 || val > 120) return
    if (DEFAULT_DURATIONS.includes(val) || customDurations.includes(val)) return
    onAddCustom(val)
    setCustomVal('')
    setShowAddInput(false)
  }

  return (
    <div className="section">
      <div className="section-lbl">Focus Duration</div>
      <div className="chips">
        {allDurations.map((min) => {
          const isCustom = !DEFAULT_DURATIONS.includes(min)
          return (
            <button
              key={min}
              className={`chip${min === workMin ? ' selected' : ''}${isCustom ? ' removable' : ''}`}
              onClick={() => onSelect(min)}
              style={min === workMin ? { borderColor: color, color } : {}}
            >
              {min}m
              {isCustom && (
                <span
                  className="chip-rm"
                  onClick={(e) => {
                    e.stopPropagation()
                    onRemoveCustom(min)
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
                if (e.key === 'Enter') submitCustom()
                if (e.key === 'Escape') {
                  setShowAddInput(false)
                  setCustomVal('')
                }
              }}
            />
            <button className="chip add-btn" onClick={submitCustom}>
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
  )
}
