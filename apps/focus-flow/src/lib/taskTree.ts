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
 * The task to auto-pin after `completedId` is checked off: the next sibling,
 * or — once siblings under a level are exhausted — the nearest ancestor's
 * next sibling, walking up as needed (ancestors themselves are never
 * returned, since they auto-complete via the rollup above). Already-checked
 * candidates are skipped, as are blank/untitled ones (e.g. an empty row left
 * over from pressing Enter) — there's nothing there to pin. Returns null
 * when there is nothing left.
 */
export function nextPinCandidate(tasks: Task[], completedId: string): string | null {
  let idx = tasks.findIndex((t) => t.id === completedId)
  const skip = (t: Task) => t.checked || !t.text.trim()

  while (idx !== -1) {
    let sib = nextSiblingIndex(tasks, idx)
    while (sib !== -1 && skip(tasks[sib])) {
      sib = nextSiblingIndex(tasks, sib)
    }
    if (sib !== -1) return tasks[sib].id
    idx = parentIndex(tasks, idx)
  }
  return null
}
