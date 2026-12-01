// src/lib/taskTree.ts
// Pure helpers over the flat Task[] outline. Nesting is expressed by `depth`
// and sibling order by array position — there is no separate parentId/order
// field, so parent/sibling relationships are derived structurally.
import type { Task } from '../types'

/** Index of the immediate parent, or -1 if the task is top-level. */
export function parentIndex(tasks: Task[], idx: number): number {
  const depth = tasks[idx].depth
  for (let i = idx - 1; i >= 0; i--) {
    if (tasks[i].depth < depth) return i
  }
  return -1
}

/** Exclusive end index of the subtree rooted at `idx` (task + all descendants). */
export function subtreeEnd(tasks: Task[], idx: number): number {
  const depth = tasks[idx].depth
  let end = idx + 1
  while (end < tasks.length && tasks[end].depth > depth) end++
  return end
}

/** Whether the task has at least one descendant directly after it. */
export function hasTaskChildren(tasks: Task[], id: string): boolean {
  const idx = tasks.findIndex((t) => t.id === id)
  return idx !== -1 && idx + 1 < tasks.length && tasks[idx + 1].depth > tasks[idx].depth
}

/** Progress for real tasks, excluding the blank editor row used for new input. */
export function taskProgress(tasks: Task[]): { done: number; total: number } {
  const countable = tasks.filter((task) => task.text.trim())
  return {
    done: countable.filter((task) => task.checked).length,
    total: countable.length,
  }
}

/** Index of the next sibling (same depth, same parent), or -1 if none. */
export function nextSiblingIndex(tasks: Task[], idx: number): number {
  const depth = tasks[idx].depth
  const end = subtreeEnd(tasks, idx)
  return end < tasks.length && tasks[end].depth === depth ? end : -1
}

/**
 * Toggle a task's checked state, cascading the change to its descendants and
 * rolling it up to ancestors — a parent is checked iff all of its immediate
 * children are checked.
 */
export function toggleTaskChecked(tasks: Task[], id: string): Task[] {
  const idx = tasks.findIndex((t) => t.id === id)
  if (idx === -1) return tasks

  const checked = !tasks[idx].checked
  const end = subtreeEnd(tasks, idx)
  let next = tasks.map((t, i) => (i >= idx && i < end ? { ...t, checked } : t))

  let child = idx
  let p = parentIndex(next, child)
  while (p !== -1) {
    const parentDepth = next[p].depth
    const childEnd = subtreeEnd(next, p)
    let allChecked = true
    let hasChild = false
    for (let i = p + 1; i < childEnd; i++) {
      if (next[i].depth === parentDepth + 1) {
        hasChild = true
        if (!next[i].checked) {
          allChecked = false
          break
        }
      }
    }
    const parentChecked = hasChild && allChecked
    if (next[p].checked === parentChecked) break // no change — nothing propagates further up
    next = next.map((t, i) => (i === p ? { ...t, checked: parentChecked } : t))
    child = p
    p = parentIndex(next, child)
  }

  return next
}

/** "Parent › Task" for a nested task, truncated to the immediate parent only. */
export function taskPinLabel(tasks: Task[], id: string): string {
  const idx = tasks.findIndex((t) => t.id === id)
  if (idx === -1) return ''
  const label = (t: Task) => t.text || 'Untitled task'
  const pIdx = parentIndex(tasks, idx)
  return pIdx === -1 ? label(tasks[idx]) : `${label(tasks[pIdx])} › ${label(tasks[idx])}`
}

/**
 * The next task in visible outline order. This walks into children before
 * later siblings, matching the order shown in the task list. Already-checked
 * candidates are skipped, as are blank/untitled ones (e.g. an empty editor
 * row). After the end, it wraps to the top. Returns null when there is no
 * other eligible task.
 */
export function nextPinCandidate(tasks: Task[], completedId: string): string | null {
  const idx = tasks.findIndex((t) => t.id === completedId)
  if (idx === -1) return null

  for (let offset = 1; offset < tasks.length; offset++) {
    const i = (idx + offset) % tasks.length
    if (!tasks[i].checked && tasks[i].text.trim()) return tasks[i].id
  }
  return null
}

/** Siblings share both depth and the structurally derived parent. */
export function siblingIndices(tasks: Task[], id: string): number[] {
  const index = tasks.findIndex((task) => task.id === id)
  if (index === -1) return []
  const parent = parentIndex(tasks, index)
  return tasks.flatMap((task, i) =>
    task.depth === tasks[index].depth && parentIndex(tasks, i) === parent ? [i] : [],
  )
}

/** Move a complete subtree into a sibling's position without changing nesting. */
export function reorderTaskSubtree(tasks: Task[], id: string, target: number): Task[] {
  const from = tasks.findIndex((task) => task.id === id)
  if (from === target || !siblingIndices(tasks, id).includes(target)) return tasks
  const end = subtreeEnd(tasks, from)
  const insertion = target > from ? subtreeEnd(tasks, target) : target
  const remaining = [...tasks.slice(0, from), ...tasks.slice(end)]
  remaining.splice(
    insertion > from ? insertion - (end - from) : insertion,
    0,
    ...tasks.slice(from, end),
  )
  return remaining
}
