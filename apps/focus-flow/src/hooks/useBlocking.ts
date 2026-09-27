import { useCallback, useEffect, useState } from 'react'
import type { BlockingMessage, BlockingResponse, BlockingStatus } from '../lib/blocking'

export async function sendBlocking(message: BlockingMessage) {
  const response = (await chrome.runtime.sendMessage(message)) as BlockingResponse | undefined
  if (!response) throw new Error('Focus Flow did not respond. Try reloading the extension.')
  if (!response.ok) throw new Error(response.error)
  return response
}

export function useBlocking() {
  const [status, setStatus] = useState<BlockingStatus | null>(null)
  const [error, setError] = useState<string | null>(null)
  const refresh = useCallback(async () => {
    try {
      setStatus((await sendBlocking({ type: 'GET_BLOCKING_STATUS' })).status)
      setError(null)
    } catch (error) {
      setError(String(error))
    }
  }, [])
  useEffect(() => {
    void refresh()
    const listener = (message: { type: string; status?: BlockingStatus }) => {
      if (message.type === 'BLOCKING_STATUS' && message.status) setStatus(message.status)
    }
    chrome.runtime.onMessage.addListener(listener)
    return () => chrome.runtime.onMessage.removeListener(listener)
  }, [refresh])
  return { status, setStatus, error, refresh }
}
