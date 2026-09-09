// src/hooks/useDetachedWindow.ts
import { useState, useEffect, useCallback } from 'react'

// Detect if we're already running as a detached window
const IS_DETACHED =
  window.location.search.includes('detached') ||
  (window.outerWidth > 0 && !chrome.extension?.getViews({ type: 'popup' }).length)

export function useDetachedWindow() {
  const [isDetached, setIsDetached] = useState(IS_DETACHED)

  // On mount, check if a detached window already exists
  useEffect(() => {
    chrome.runtime.sendMessage({ type: 'GET_WINDOW_ID' }, (res) => {
      if (res?.windowId != null) setIsDetached(true)
    })
  }, [])

  const detach = useCallback(() => {
    chrome.runtime.sendMessage({ type: 'OPEN_WINDOW' }, () => {
      window.close()
    })
  }, [])

  const attach = useCallback(() => {
    window.close()
  }, [])

  return { isDetached, detach, attach }
}
