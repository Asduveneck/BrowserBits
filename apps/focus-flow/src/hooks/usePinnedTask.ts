// src/hooks/usePinnedTask.ts
import { useState, useEffect, useCallback } from 'react'
import type { Task, PinAdvanceBehavior } from '../types'
import { hasTaskChildren, taskPinLabel, nextPinCandidate } from '../lib/taskTree'

interface StoredData {
  pinnedTaskId?: string
  tasks?: Task[]
  pinAdvanceBehavior?: PinAdvanceBehavior
}

export function usePinnedTask() {
  const [pinnedTaskId, setPinnedTaskIdRaw] = useState<string | null>(null)
  const [tasks, setTasks] = useState<Task[]>([])
  const [advanceBehavior, setAdvanceBehaviorRaw] = useState<PinAdvanceBehavior>('ask')

  useEffect(() => {
    chrome.storage.local.get(['pinnedTaskId', 'tasks', 'pinAdvanceBehavior'], (d: StoredData) => {
      if (d.pinnedTaskId) setPinnedTaskIdRaw(d.pinnedTaskId)
      if (d.tasks) setTasks(d.tasks)
      if (d.pinAdvanceBehavior) setAdvanceBehaviorRaw(d.pinAdvanceBehavior)
    })

    // Listen for task updates from other panels
    const handler = () => {
      chrome.storage.local.get(['pinnedTaskId', 'tasks', 'pinAdvanceBehavior'], (d: StoredData) => {
        if (d.tasks) setTasks(d.tasks)
        if (d.pinAdvanceBehavior) setAdvanceBehaviorRaw(d.pinAdvanceBehavior)

        setPinnedTaskIdRaw(d.pinnedTaskId ?? null)
        if (!d.pinnedTaskId) return
        const task = d.tasks?.find((t) => t.id === d.pinnedTaskId)

        if (task && !task.checked) return // still pinned and unfinished — nothing to do

        if (!task) {
          // Pinned task was deleted — just unpin, regardless of advance setting.
          setPinnedTaskIdRaw(null)
          chrome.storage.local.remove('pinnedTaskId')
          return
        }

        // Pinned task was completed.
        const nextId =
          d.pinAdvanceBehavior === 'auto-advance' && d.tasks
            ? nextPinCandidate(d.tasks, task.id)
            : null

        setPinnedTaskIdRaw(nextId)
        if (nextId) {
          chrome.storage.local.set({ pinnedTaskId: nextId })
        } else {
          chrome.storage.local.remove('pinnedTaskId')
        }
      })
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

  const setAdvanceBehavior = useCallback((behavior: PinAdvanceBehavior) => {
    setAdvanceBehaviorRaw(behavior)
    chrome.storage.local.set({ pinAdvanceBehavior: behavior })
  }, [])

  // Skip to the next task without marking the current one complete.
  const advanceToNextTask = useCallback(() => {
    if (!pinnedTaskId) return
    const nextId = nextPinCandidate(tasks, pinnedTaskId)
    setPinnedTaskIdRaw(nextId)
    if (nextId) {
      chrome.storage.local.set({ pinnedTaskId: nextId })
    } else {
      chrome.storage.local.remove('pinnedTaskId')
    }
  }, [pinnedTaskId, tasks])

  const pinnedTask = pinnedTaskId ? (tasks.find((t) => t.id === pinnedTaskId) ?? null) : null
  const pinnedTaskLabel = pinnedTaskId ? taskPinLabel(tasks, pinnedTaskId) : null
  const pinnedTaskHasChildren = pinnedTaskId ? hasTaskChildren(tasks, pinnedTaskId) : false

  return {
    pinnedTask,
    pinnedTaskLabel,
    pinnedTaskHasChildren,
    pinnedTaskId,
    setPinnedTaskId,
    advanceToNextTask,
    advanceBehavior,
    setAdvanceBehavior,
  }
}
