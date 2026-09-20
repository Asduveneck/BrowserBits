// src/hooks/useWorkSessions.ts
import { useState, useEffect, useCallback } from 'react'
import { normalizeSession } from '../lib/activity'
import type { WorkSession, BgMessage } from '../types'

interface StoredData {
  workSessions?: WorkSession[]
}

function send(msg: BgMessage): Promise<unknown> {
  return chrome.runtime.sendMessage(msg)
}

export function useWorkSessions() {
  const [sessions, setSessions] = useState<WorkSession[]>([])

  useEffect(() => {
    const load = () => {
      chrome.storage.local.get('workSessions', (d: StoredData) => {
        setSessions((d.workSessions ?? []).map(normalizeSession))
      })
    }
    load()

    // background.ts is the sole writer; re-read whenever it updates the log.
    chrome.storage.onChanged.addListener(load)
    return () => chrome.storage.onChanged.removeListener(load)
  }, [])

  // Mutations route through background.ts (rather than writing storage directly) so
  // its in-memory workSessions copy — the source saveWorkSessions() persists
  // from — doesn't go stale and clobber the change on the next write.
  const deleteSession = useCallback((id: string) => {
    send({ type: 'DELETE_WORK_SESSION', id })
  }, [])

  const updateSession = useCallback((session: WorkSession) => {
    send({ type: 'UPDATE_WORK_SESSION', session })
  }, [])

  return { sessions, deleteSession, updateSession }
}
