// src/components/PinnedTaskBanner.tsx
import type { ReactNode } from 'react'
import { useState } from 'react'
import { Icon } from './Icon'

interface Props {
  delegationAction: ReactNode
  label: string
  hasChildren: boolean
  onUnpin: () => void
  onComplete: () => void
  onAdvance: () => void
}

const SEPARATOR = ' › '

export default function PinnedTaskBanner({
  label,
  hasChildren,
  onUnpin,
  onComplete,
  onAdvance,
  delegationAction,
}: Props) {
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
        data-tooltip="Mark task done"
        aria-label="Mark task done"
      >
        <Icon name="done" />
      </button>
      <div className="pinned-body">
        {parent && <span className="pinned-parent">{parent}</span>}
        <div className="pinned-title-row">
          <span className="pinned-text">{text}</span>
          {hasChildren && (
            <span
              className="pinned-warning"
              data-tooltip="Completing this parent task also completes its subtasks"
              aria-label="Completing this parent task also completes its subtasks"
            >
              *
            </span>
          )}
        </div>
      </div>
      <div className="pinned-controls">
        {delegationAction}
        <button
          className="pinned-action"
          onClick={onAdvance}
          data-tooltip="Skip to next task"
          aria-label="Skip to next task"
        >
          <Icon name="next" />
        </button>
        <button
          className="pinned-overflow"
          onClick={onUnpin}
          data-tooltip="Unpin"
          aria-label="Unpin"
        >
          <Icon name="unpin" />
        </button>
      </div>
    </div>
  )
}
