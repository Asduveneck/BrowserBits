import { describe, it, expect } from 'vitest'
import {
  reorderTaskSubtree,
  siblingIndices,
  parentIndex,
  subtreeEnd,
  nextSiblingIndex,
  toggleTaskChecked,
  taskPinLabel,
  nextPinCandidate,
  hasTaskChildren,
  taskProgress,
} from './taskTree'
import type { Task } from '../types'

function t(id: string, depth: number, checked = false): Task {
  return { id, text: id, depth, checked }
}

// A (0)
//   A1 (1)
//   A2 (1)
// B (0)
//   B1 (1)
//     B1a (2)
//     B1b (2)
//   B2 (1)
// C (0)
const TREE: Task[] = [
  t('A', 0),
  t('A1', 1),
  t('A2', 1),
  t('B', 0),
  t('B1', 1),
  t('B1a', 2),
  t('B1b', 2),
  t('B2', 1),
  t('C', 0),
]

const idx = (tasks: Task[], id: string) => tasks.findIndex((x) => x.id === id)

describe('parentIndex', () => {
  it('finds the immediate parent', () => {
    expect(parentIndex(TREE, idx(TREE, 'A1'))).toBe(idx(TREE, 'A'))
    expect(parentIndex(TREE, idx(TREE, 'B1a'))).toBe(idx(TREE, 'B1'))
  })

  it('returns -1 for a top-level task', () => {
    expect(parentIndex(TREE, idx(TREE, 'B'))).toBe(-1)
  })
})

describe('subtreeEnd', () => {
  it('spans a task and all its descendants', () => {
    expect(subtreeEnd(TREE, idx(TREE, 'B'))).toBe(idx(TREE, 'C'))
    expect(subtreeEnd(TREE, idx(TREE, 'B1'))).toBe(idx(TREE, 'B2'))
  })

  it('is idx + 1 for a leaf task', () => {
    expect(subtreeEnd(TREE, idx(TREE, 'A1'))).toBe(idx(TREE, 'A2'))
  })
})

describe('hasTaskChildren', () => {
  it('distinguishes parents from leaf tasks', () => {
    expect(hasTaskChildren(TREE, 'A')).toBe(true)
    expect(hasTaskChildren(TREE, 'B1')).toBe(true)
    expect(hasTaskChildren(TREE, 'A1')).toBe(false)
  })
})

describe('taskProgress', () => {
  it('does not count blank editor rows', () => {
    expect(taskProgress([{ ...t('blank', 0), text: '' }])).toEqual({ done: 0, total: 0 })
  })

  it('counts completed non-blank tasks', () => {
    expect(taskProgress([t('A', 0, true), t('B', 0), { ...t('blank', 0), text: ' ' }])).toEqual({
      done: 1,
      total: 2,
    })
  })
})

describe('nextSiblingIndex', () => {
  it('finds the next sibling at the same depth', () => {
    expect(nextSiblingIndex(TREE, idx(TREE, 'A1'))).toBe(idx(TREE, 'A2'))
    expect(nextSiblingIndex(TREE, idx(TREE, 'B1a'))).toBe(idx(TREE, 'B1b'))
  })

  it('returns -1 when the task is the last child', () => {
    expect(nextSiblingIndex(TREE, idx(TREE, 'A2'))).toBe(-1)
    expect(nextSiblingIndex(TREE, idx(TREE, 'B1b'))).toBe(-1)
  })

  it('returns -1 for the last top-level task', () => {
    expect(nextSiblingIndex(TREE, idx(TREE, 'C'))).toBe(-1)
  })
})

describe('taskPinLabel', () => {
  it('shows only the task name at the top level', () => {
    expect(taskPinLabel(TREE, 'A')).toBe('A')
  })

  it('shows "parent › task" for a nested task', () => {
    expect(taskPinLabel(TREE, 'A1')).toBe('A › A1')
  })

  it('truncates to the immediate parent only, deeper than one level', () => {
    expect(taskPinLabel(TREE, 'B1a')).toBe('B1 › B1a')
  })

  it('falls back to "Untitled task" for blank text', () => {
    const tasks = [t('A', 0), { ...t('A1', 1), text: '' }]
    expect(taskPinLabel(tasks, 'A1')).toBe('A › Untitled task')
  })
})

describe('toggleTaskChecked', () => {
  it('cascades checking down to all descendants', () => {
    const next = toggleTaskChecked(TREE, 'B1')
    expect(next[idx(TREE, 'B1')].checked).toBe(true)
    expect(next[idx(TREE, 'B1a')].checked).toBe(true)
    expect(next[idx(TREE, 'B1b')].checked).toBe(true)
    // siblings/parent untouched
    expect(next[idx(TREE, 'B2')].checked).toBe(false)
    expect(next[idx(TREE, 'B')].checked).toBe(false)
  })

  it('rolls up to the parent when all immediate children become checked', () => {
    let tasks = toggleTaskChecked(TREE, 'A1')
    expect(tasks[idx(TREE, 'A')].checked).toBe(false)
    tasks = toggleTaskChecked(tasks, 'A2')
    expect(tasks[idx(TREE, 'A')].checked).toBe(true)
  })

  it('rolls up through multiple levels', () => {
    let tasks = toggleTaskChecked(TREE, 'B1a')
    tasks = toggleTaskChecked(tasks, 'B1b')
    expect(tasks[idx(TREE, 'B1')].checked).toBe(true)
    expect(tasks[idx(TREE, 'B')].checked).toBe(false) // B2 still unchecked
    tasks = toggleTaskChecked(tasks, 'B2')
    expect(tasks[idx(TREE, 'B')].checked).toBe(true)
  })

  it('unchecking cascades down and rolls the uncheck back up through ancestors', () => {
    let tasks = toggleTaskChecked(TREE, 'B1a')
    tasks = toggleTaskChecked(tasks, 'B1b')
    tasks = toggleTaskChecked(tasks, 'B2')
    expect(tasks[idx(TREE, 'B')].checked).toBe(true)

    // Uncheck a leaf two levels down; B1 and B should both unwind.
    tasks = toggleTaskChecked(tasks, 'B1a')
    expect(tasks[idx(TREE, 'B1a')].checked).toBe(false)
    expect(tasks[idx(TREE, 'B1')].checked).toBe(false)
    expect(tasks[idx(TREE, 'B')].checked).toBe(false)
    // B1b and B2 remain checked
    expect(tasks[idx(TREE, 'B1b')].checked).toBe(true)
    expect(tasks[idx(TREE, 'B2')].checked).toBe(true)
  })

  it('is a no-op for an unknown id', () => {
    expect(toggleTaskChecked(TREE, 'nope')).toBe(TREE)
  })
})

describe('nextPinCandidate', () => {
  it('walks through the outline in visible order, including children', () => {
    expect(nextPinCandidate(TREE, 'A')).toBe('A1')
    expect(nextPinCandidate(TREE, 'A1')).toBe('A2')
    expect(nextPinCandidate(TREE, 'B')).toBe('B1')
    expect(nextPinCandidate(TREE, 'B1')).toBe('B1a')
    expect(nextPinCandidate(TREE, 'B1a')).toBe('B1b')
  })

  it('continues to the next item after a subtree', () => {
    expect(nextPinCandidate(TREE, 'A2')).toBe('B')
    expect(nextPinCandidate(TREE, 'B1b')).toBe('B2')
    expect(nextPinCandidate(TREE, 'B2')).toBe('C')
  })

  it('skips already-checked candidates', () => {
    const tasks = [t('D', 0), t('E', 0, true), t('F', 0)]
    expect(nextPinCandidate(tasks, 'D')).toBe('F')
  })

  it('skips blank/untitled candidates', () => {
    const tasks = [t('D', 0), { ...t('E', 0), text: '' }, t('F', 0)]
    expect(nextPinCandidate(tasks, 'D')).toBe('F')
  })

  it('returns null when only a blank row is left', () => {
    const tasks = [t('D', 0), { ...t('E', 0), text: '' }]
    expect(nextPinCandidate(tasks, 'D')).toBeNull()
  })

  it('wraps from the last task to the first eligible task', () => {
    expect(nextPinCandidate(TREE, 'C')).toBe('A')
  })

  it('returns null when every other task is checked', () => {
    const tasks = [t('A', 0, true), t('B', 0)]
    expect(nextPinCandidate(tasks, 'B')).toBeNull()
  })

  it('returns null for an unknown id', () => {
    expect(nextPinCandidate(TREE, 'nope')).toBeNull()
  })
})

describe('subtree reordering', () => {
  const tasks = [t('a', 0), t('a1', 1), t('a2', 1), t('b', 0), t('b1', 1), t('c', 0)]
  it('moves descendants with their parent in both directions without changing data', () => {
    const moved = reorderTaskSubtree(tasks, 'a', 3)
    expect(moved.map((task) => task.id)).toEqual(['b', 'b1', 'a', 'a1', 'a2', 'c'])
    expect(reorderTaskSubtree(moved, 'a', 0)).toEqual(tasks)
    expect(moved.find((task) => task.id === 'a1')).toBe(tasks[1])
  })
  it('limits nested movement to siblings with the same parent', () => {
    expect(siblingIndices(tasks, 'a1')).toEqual([1, 2])
    expect(reorderTaskSubtree(tasks, 'a1', 4)).toBe(tasks)
    expect(reorderTaskSubtree(tasks, 'a', -1)).toBe(tasks)
    expect(reorderTaskSubtree(tasks, 'missing', 0)).toBe(tasks)
    expect(reorderTaskSubtree(tasks, 'a1', 2).map((task) => task.id)).toEqual([
      'a',
      'a2',
      'a1',
      'b',
      'b1',
      'c',
    ])
  })
})
