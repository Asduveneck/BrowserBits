// src/components/PinnedTaskBanner.tsx
import { useState } from 'react'
import { Icon } from './Icon'

interface Props {
  label: string
  onUnpin: () => void
  onComplete: () => void
  onAdvance: () => void
}

const SEPARATOR = ' › '

export default function PinnedTaskBanner({ label, onUnpin, onComplete, onAdvance }: Props) {
  const [isHovered, setIsHovered] = useState(false)

  const sepIdx = label.indexOf(SEPARATOR)
  const parent = sepIdx === -1 ? null : label.slice(0, sepIdx)
  const text = sepIdx === -1 ? label : label.slice(sepIdx + SEPARATOR.length)

  return (
    <div
      className={`pinned-banner${isHovered ? ' is-hovered' : ''}`}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <button
        className="pinned-check"
        onClick={onComplete}
        title="Mark task done"
        aria-label="Mark task done"
      >
        <Icon name="done" />
      </button>
      <div className="pinned-body">
        {parent && <span className="pinned-parent">{parent}</span>}
        <span className="pinned-text">{text}</span>
      </div>
      <div className="pinned-controls">
        <button
          className="pinned-action"
          onClick={onAdvance}
          title="Skip to next task"
          aria-label="Skip to next task"
        >
          <Icon name="next" />
        </button>
        <button className="pinned-overflow" onClick={onUnpin} title="Unpin" aria-label="Unpin">
          <Icon name="unpin" />
        </button>
      </div>
    </div>
  )
}
