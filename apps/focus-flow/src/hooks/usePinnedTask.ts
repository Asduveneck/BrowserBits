// src/hooks/usePinnedTask.ts
import { useState, useEffect, useCallback } from 'react'
import type { Task, PinAdvanceBehavior, BgMessage } from '../types'
import { hasTaskChildren, taskPinLabel, nextPinCandidate } from '../lib/taskTree'

interface StoredData {
  pinnedTaskId?: string | null
  tasks?: Task[]
  pinAdvanceBehavior?: PinAdvanceBehavior
}

// The background worker owns `pinnedTaskId`, including unpinning or
// auto-advancing when the pinned task is completed or deleted.
function sendPin(taskId: string | null) {
  void chrome.runtime.sendMessage({ type: 'SET_PIN', taskId } satisfies BgMessage)
}

export function usePinnedTask() {
  const [pinnedTaskId, setPinnedTaskIdRaw] = useState<string | null>(null)
  const [tasks, setTasks] = useState<Task[]>([])
  const [advanceBehavior, setAdvanceBehaviorRaw] = useState<PinAdvanceBehavior>('ask')

  useEffect(() => {
    const load = () => {
      chrome.storage.local.get(['pinnedTaskId', 'tasks', 'pinAdvanceBehavior'], (d: StoredData) => {
        setPinnedTaskIdRaw(d.pinnedTaskId ?? null)
        if (d.tasks) setTasks(d.tasks)
        if (d.pinAdvanceBehavior) setAdvanceBehaviorRaw(d.pinAdvanceBehavior)
      })
    }
    load()
    // Keep other open panels (e.g. the detached window) in sync.
    chrome.storage.onChanged.addListener(load)
    return () => chrome.storage.onChanged.removeListener(load)
  }, [])

  const setPinnedTaskId = useCallback((id: string | null) => {
    setPinnedTaskIdRaw(id)
    sendPin(id)
  }, [])

  const setAdvanceBehavior = useCallback((behavior: PinAdvanceBehavior) => {
    setAdvanceBehaviorRaw(behavior)
    chrome.storage.local.set({ pinAdvanceBehavior: behavior })
  }, [])

  // Skip to the next task without marking the current one complete.
  const advanceToNextTask = useCallback(() => {
    if (!pinnedTaskId) return
    setPinnedTaskId(nextPinCandidate(tasks, pinnedTaskId))
  }, [pinnedTaskId, tasks, setPinnedTaskId])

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
