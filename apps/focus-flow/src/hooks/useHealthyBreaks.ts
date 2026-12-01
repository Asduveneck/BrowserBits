import { useCallback, useEffect, useState } from 'react'
import { DEFAULT_HEALTHY_BREAK_SETTINGS } from '../lib/healthyBreaks'
import type { HealthyBreakSettings } from '../types'

export function useHealthyBreaks() {
  const [settings, setSettings] = useState<HealthyBreakSettings>(DEFAULT_HEALTHY_BREAK_SETTINGS)

  useEffect(() => {
    chrome.runtime
      .sendMessage({ type: 'GET_HEALTHY_BREAK_SETTINGS' })
      .then((response: { settings: HealthyBreakSettings }) => setSettings(response.settings))
    const changed = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
      if (area === 'local' && changes.healthyBreakSettings)
        setSettings(changes.healthyBreakSettings.newValue as HealthyBreakSettings)
    }
    chrome.storage.onChanged.addListener(changed)
    return () => chrome.storage.onChanged.removeListener(changed)
  }, [])

  const updateSettings = useCallback(async (payload: Partial<HealthyBreakSettings>) => {
    const response = (await chrome.runtime.sendMessage({
      type: 'SET_HEALTHY_BREAK_SETTINGS',
      payload,
    })) as { settings: HealthyBreakSettings }
    setSettings(response.settings)
  }, [])

  return { settings, updateSettings }
}
