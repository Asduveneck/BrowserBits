// src/components/SessionDots.tsx
interface Props {
  sessionCount: number
  sessionPos: number
  sessionsCompleted: number
  longBreakEnabled: boolean
  color: string
  onReset: () => void
}

export default function SessionDots({
  sessionCount,
  sessionPos,
  sessionsCompleted,
  longBreakEnabled,
  color,
  onReset,
}: Props) {
  return (
    <div className="session-row">
      <span className="session-label">Sessions</span>
      <div className="session-dots">
        {Array.from({ length: sessionCount }).map((_, i) => (
          <div
            key={i}
            className={`session-dot${i < sessionPos ? ' done' : ''}${i === sessionCount - 1 && longBreakEnabled ? ' long-marker' : ''}`}
            style={i < sessionPos ? { background: color, borderColor: color } : {}}
          />
        ))}
      </div>
      <span className="session-label">{sessionsCompleted} done</span>
      <button
        type="button"
        className="icon-btn"
        data-tooltip="Reset session count"
        aria-label="Reset session count"
        disabled={sessionsCompleted === 0}
        onClick={onReset}
      >
        ↺
      </button>
    </div>
  )
}
