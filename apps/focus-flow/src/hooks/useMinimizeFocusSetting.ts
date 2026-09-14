// src/hooks/useMinimizeFocusSetting.ts
import { useState, useEffect, useCallback } from 'react'

const STORAGE_KEY = 'minimizeTimerInFocus'

interface StoredData {
  [STORAGE_KEY]?: boolean
}

export function useMinimizeFocusSetting() {
  const [minimizeInFocus, setMinimizeInFocusRaw] = useState(false)

  useEffect(() => {
    chrome.storage.local.get(STORAGE_KEY, (d: StoredData) => {
      if (d[STORAGE_KEY] !== undefined) setMinimizeInFocusRaw(d[STORAGE_KEY])
    })

    // Keep other open panels (e.g. the detached window) in sync.
    const handler = () => {
      chrome.storage.local.get(STORAGE_KEY, (d: StoredData) => {
        setMinimizeInFocusRaw(d[STORAGE_KEY] ?? false)
      })
    }
    chrome.storage.onChanged.addListener(handler)
    return () => chrome.storage.onChanged.removeListener(handler)
  }, [])

  const setMinimizeInFocus = useCallback((value: boolean) => {
    setMinimizeInFocusRaw(value)
    chrome.storage.local.set({ [STORAGE_KEY]: value })
  }, [])

  return { minimizeInFocus, setMinimizeInFocus }
}
