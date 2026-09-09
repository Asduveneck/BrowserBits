// src/components/PinnedTaskBanner.tsx
import type { Task } from '../types'

interface Props {
  task: Task
  onUnpin: () => void
}

export default function PinnedTaskBanner({ task, onUnpin }: Props) {
  return (
    <div className="pinned-banner">
      <span className="pinned-icon">◎</span>
      <span className="pinned-text">{task.text || 'Untitled task'}</span>
      <button className="pinned-clear" onClick={onUnpin} title="Unpin">
        ×
      </button>
    </div>
  )
}
