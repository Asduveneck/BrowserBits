import { useCallback, useEffect, useState } from 'react'
import type { BgMessage, DelegationSession, ReviewState } from '../types'

function send(message: BgMessage): Promise<unknown> {
  return chrome.runtime.sendMessage(message)
}

export function useActivity() {
  const [delegations, setDelegations] = useState<DelegationSession[]>([])
  const [review, setReview] = useState<ReviewState | null>(null)
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const load = () => {
      void chrome.storage.local.get(['delegationSessions', 'reviewState']).then((d) => {
        setDelegations(d.delegationSessions ?? [])
        setReview(d.reviewState ?? null)
      })
    }
    load()
    chrome.storage.onChanged.addListener(load)
    const interval = setInterval(() => setNow(Date.now()), 1000)
    return () => {
      clearInterval(interval)
      chrome.storage.onChanged.removeListener(load)
    }
  }, [])

  const clearHistory = useCallback(() => {
    send({ type: 'CLEAR_ACTIVITY_HISTORY' })
  }, [])

  const deleteDelegation = useCallback((id: string) => {
    send({ type: 'DELETE_DELEGATION_SESSION', id })
  }, [])

  const updateDelegation = useCallback((session: DelegationSession) => {
    send({ type: 'UPDATE_DELEGATION_SESSION', session })
  }, [])

  return { delegations, review, now, clearHistory, deleteDelegation, updateDelegation }
}
