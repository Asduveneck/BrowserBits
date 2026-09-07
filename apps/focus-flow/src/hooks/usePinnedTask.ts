// src/hooks/usePinnedTask.ts
import { useState, useEffect, useCallback } from 'react'
import type { Task } from '../types'

export function usePinnedTask() {
  const [pinnedTaskId, setPinnedTaskIdRaw] = useState<string | null>(null)
  const [tasks, setTasks] = useState<Task[]>([])

  useEffect(() => {
    chrome.storage.local.get(
      ['pinnedTaskId', 'tasks'],
      (d: { pinnedTaskId?: string; tasks?: Task[] }) => {
        if (d.pinnedTaskId) setPinnedTaskIdRaw(d.pinnedTaskId)
        if (d.tasks) setTasks(d.tasks)
      },
    )

    // Listen for task updates from other panels
    const handler = () => {
      chrome.storage.local.get(
        ['pinnedTaskId', 'tasks'],
        (d: { pinnedTaskId?: string; tasks?: Task[] }) => {
          if (d.tasks) setTasks(d.tasks)
          // Auto-unpin if pinned task was checked or deleted
          if (d.pinnedTaskId) {
            const task = d.tasks?.find((t) => t.id === d.pinnedTaskId)
            if (!task || task.checked) {
              setPinnedTaskIdRaw(null)
              chrome.storage.local.remove('pinnedTaskId')
            }
          }
        },
      )
    }

    chrome.storage.onChanged.addListener(handler)
    return () => chrome.storage.onChanged.removeListener(handler)
  }, [])

  const setPinnedTaskId = useCallback((id: string | null) => {
    setPinnedTaskIdRaw(id)
    if (id) {
      chrome.storage.local.set({ pinnedTaskId: id })
    } else {
      chrome.storage.local.remove('pinnedTaskId')
    }
  }, [])

  const pinnedTask = pinnedTaskId ? (tasks.find((t) => t.id === pinnedTaskId) ?? null) : null

  return { pinnedTask, pinnedTaskId, setPinnedTaskId }
}
