// src/hooks/useTasks.ts
import { useState, useEffect, useCallback } from 'react'
import type { Task } from '../types'

function uid() {
  return Math.random().toString(36).slice(2, 10)
}

const hasExtStorage = typeof chrome !== 'undefined' && !!chrome.storage?.local

function storageGet(cb: (tasks: Task[] | undefined) => void) {
  if (hasExtStorage) {
    chrome.storage.local.get('tasks', (d: { tasks?: Task[] }) => cb(d.tasks))
  } else {
    try {
      const raw = localStorage.getItem('ff_tasks')
      cb(raw ? (JSON.parse(raw) as Task[]) : undefined)
    } catch {
      cb(undefined)
    }
  }
}

function storageSet(tasks: Task[]) {
  if (hasExtStorage) {
    chrome.storage.local.set({ tasks })
  } else {
    localStorage.setItem('ff_tasks', JSON.stringify(tasks))
  }
}

export function useTasks() {
  const [tasks, setTasksRaw] = useState<Task[]>([])

  useEffect(() => {
    storageGet((saved) => {
      if (saved) setTasksRaw(saved)
    })
  }, [])

  const persist = useCallback((next: Task[]) => {
    setTasksRaw(next)
    storageSet(next)
  }, [])

  // ── CRUD ────────────────────────────────────────────────────────────────

  const addTask = useCallback((text: string, depth: number, afterId?: string): string => {
    const newTask: Task = { id: uid(), text, depth, checked: false }
    const resultId = newTask.id
    setTasksRaw((prev) => {
      let next: Task[]
      if (afterId) {
        const idx = prev.findIndex((t) => t.id === afterId)
        next = [...prev.slice(0, idx + 1), newTask, ...prev.slice(idx + 1)]
      } else {
        next = [...prev, newTask]
      }
      storageSet(next)
      return next
    })
    return resultId
  }, [])

  const updateTask = useCallback((id: string, patch: Partial<Task>) => {
    setTasksRaw((prev) => {
      const next = prev.map((t) => (t.id === id ? { ...t, ...patch } : t))
      storageSet(next)
      return next
    })
  }, [])

  const deleteTask = useCallback((id: string) => {
    setTasksRaw((prev) => {
      // delete task + all children that follow
      const idx = prev.findIndex((t) => t.id === id)
      if (idx === -1) return prev
      const depth = prev[idx].depth
      let end = idx + 1
      while (end < prev.length && prev[end].depth > depth) end++
      const next = [...prev.slice(0, idx), ...prev.slice(end)]
      storageSet(next)
      return next
    })
  }, [])

  const toggleTask = useCallback((id: string) => {
    setTasksRaw((prev) => {
      const idx = prev.findIndex((t) => t.id === id)
      if (idx === -1) return prev
      const newChecked = !prev[idx].checked
      const depth = prev[idx].depth

      let inSubtree = true
      const next = prev.map((t, i) => {
        if (i === idx) return { ...t, checked: newChecked }
        if (i > idx) {
          if (t.depth <= depth) inSubtree = false
          if (inSubtree) return { ...t, checked: newChecked }
        }
        return t
      })

      // If unchecking, uncheck parent
      if (!newChecked) {
        for (let i = idx - 1; i >= 0; i--) {
          if (next[i].depth < depth) {
            next[i] = { ...next[i], checked: false }
            break
          }
        }
      }

      storageSet(next)
      return next
    })
  }, [])

  const indentTask = useCallback((id: string) => {
    setTasksRaw((prev) => {
      const idx = prev.findIndex((t) => t.id === id)
      if (idx === -1) return prev
      const maxDepth = idx > 0 ? prev[idx - 1].depth + 1 : 0
      if (prev[idx].depth >= maxDepth || prev[idx].depth >= 4) return prev
      const next = prev.map((t, i) => (i === idx ? { ...t, depth: t.depth + 1 } : t))
      storageSet(next)
      return next
    })
  }, [])

  const outdentTask = useCallback((id: string) => {
    setTasksRaw((prev) => {
      const idx = prev.findIndex((t) => t.id === id)
      if (idx === -1 || prev[idx].depth === 0) return prev
      const next = prev.map((t, i) => (i === idx ? { ...t, depth: t.depth - 1 } : t))
      storageSet(next)
      return next
    })
  }, [])

  const moveTask = useCallback((id: string, direction: 'up' | 'down') => {
    setTasksRaw((prev) => {
      const idx = prev.findIndex((t) => t.id === id)
      if (idx === -1) return prev
      const next = [...prev]
      const swapIdx = direction === 'up' ? idx - 1 : idx + 1
      if (swapIdx < 0 || swapIdx >= next.length) return prev
      ;[next[idx], next[swapIdx]] = [next[swapIdx], next[idx]]
      storageSet(next)
      return next
    })
  }, [])

  const reorderTask = useCallback((id: string, toIndex: number) => {
    setTasksRaw((prev) => {
      const fromIndex = prev.findIndex((t) => t.id === id)
      if (fromIndex === -1 || fromIndex === toIndex) return prev
      const next = [...prev]
      const [item] = next.splice(fromIndex, 1)
      next.splice(toIndex, 0, item)
      storageSet(next)
      return next
    })
  }, [])

  const importMarkdown = useCallback(
    (md: string) => {
      const lines = md.split('\n')
      const imported: Task[] = []
      for (const line of lines) {
        const m = line.match(/^(\s*)[-*]\s+\[([ xX])\]\s+(.+)$/)
        if (!m) continue
        imported.push({
          id: uid(),
          text: m[3].trim(),
          depth: Math.floor(m[1].length / 2),
          checked: m[2].toLowerCase() === 'x',
        })
      }
      persist(imported)
    },
    [persist],
  )

  const uncheckAll = useCallback(() => {
    setTasksRaw((prev) => {
      const next = prev.map((t) => ({ ...t, checked: false }))
      storageSet(next)
      return next
    })
  }, [])

  const clearAll = useCallback(() => persist([]), [persist])

  const done = tasks.filter((t) => t.checked).length

  return {
    tasks,
    done,
    addTask,
    updateTask,
    deleteTask,
    toggleTask,
    indentTask,
    outdentTask,
    moveTask,
    reorderTask,
    importMarkdown,
    uncheckAll,
    clearAll,
  }
}
