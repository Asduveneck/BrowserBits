// src/hooks/useTaskDragReorder.ts
import { useEffect, useRef, useState, type PointerEvent } from 'react'
import type { Task } from '../types'
import { siblingIndices } from '../lib/taskTree'

interface DragState {
  id: string
  startY: number
  currentIndex: number
  ghost: HTMLElement | null
  items: HTMLElement[]
}

export function useTaskDragReorder(
  tasks: Task[],
  reorderTask: (id: string, toIndex: number) => void,
) {
  const listRef = useRef<HTMLDivElement>(null)
  const dragState = useRef<DragState | null>(null)
  const [draggingId, setDraggingId] = useState<string | null>(null)
  const [dropIndex, setDropIndex] = useState<number | null>(null)

  useEffect(() => () => dragState.current?.ghost?.remove(), [])

  function onDragPointerCancel() {
    dragState.current?.ghost?.remove()
    dragState.current = null
    setDraggingId(null)
    setDropIndex(null)
  }

  function getItemEls(): HTMLElement[] {
    if (!listRef.current) return []
    return Array.from(listRef.current.querySelectorAll<HTMLElement>('.task-item'))
  }

  function onDragHandlePointerDown(e: PointerEvent<Element>, id: string) {
    e.preventDefault()
    const items = getItemEls()
    const idx = tasks.findIndex((t) => t.id === id)

    // Create ghost
    const sourceEl = items[idx]
    if (!sourceEl) return
    const rect = sourceEl.getBoundingClientRect()
    const ghost = sourceEl.cloneNode(true) as HTMLElement
    ghost.style.cssText = `
      position: fixed; left: ${rect.left}px; top: ${rect.top}px;
      width: ${rect.width}px; opacity: 0.85; pointer-events: none;
      z-index: 9999; box-shadow: 0 8px 24px var(--shadow);
      border-radius: 6px; background: var(--surface2);
      border: 1px solid var(--border2);
    `
    document.body.appendChild(ghost)

    dragState.current = { id, startY: e.clientY, currentIndex: idx, ghost, items }
    setDraggingId(id)
    setDropIndex(idx)

    ;(e.target as HTMLElement).setPointerCapture(e.pointerId)
  }

  function onDragPointerMove(e: PointerEvent<Element>) {
    const ds = dragState.current
    if (!ds || !ds.ghost) return

    ds.ghost.style.top = `${e.clientY - 16}px`

    // Find drop target
    const items = getItemEls()
    let newIndex = ds.currentIndex
    for (const i of siblingIndices(tasks, ds.id)) {
      const r = items[i].getBoundingClientRect()
      if (e.clientY < r.top + r.height / 2) {
        newIndex = i
        break
      }
      newIndex = i
    }
    setDropIndex(newIndex)
  }

  function onDragPointerUp() {
    const ds = dragState.current
    if (!ds) return
    ds.ghost?.remove()

    const fromIdx = tasks.findIndex((t) => t.id === ds.id)
    if (dropIndex !== null && dropIndex !== fromIdx) {
      reorderTask(ds.id, dropIndex)
    }

    dragState.current = null
    setDraggingId(null)
    setDropIndex(null)
  }

  return {
    listRef,
    draggingId,
    dropIndex,
    onDragHandlePointerDown,
    onDragPointerMove,
    onDragPointerUp,
    onDragPointerCancel,
  }
}
