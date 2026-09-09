// src/components/SessionDots.tsx
interface Props {
  sessionCount: number
  sessionPos: number
  sessionsCompleted: number
  longBreakEnabled: boolean
  color: string
}

export default function SessionDots({
  sessionCount,
  sessionPos,
  sessionsCompleted,
  longBreakEnabled,
  color,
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
    </div>
  )
}
