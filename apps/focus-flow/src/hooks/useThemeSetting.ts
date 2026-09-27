// src/hooks/useThemeSetting.ts
import { useState, useEffect, useCallback } from 'react'
import { THEME_STORAGE_KEY } from '../initTheme'
import { parseThemePreference, type ThemePreference } from '../lib/theme'

export function useThemeSetting() {
  const [theme, setThemeRaw] = useState<ThemePreference>('system')

  useEffect(() => {
    chrome.storage.local.get(THEME_STORAGE_KEY, (d) => {
      setThemeRaw(parseThemePreference(d[THEME_STORAGE_KEY]))
    })

    // Keep other open panels (e.g. the detached window) in sync.
    const handler = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
      if (area === 'local' && THEME_STORAGE_KEY in changes) {
        setThemeRaw(parseThemePreference(changes[THEME_STORAGE_KEY].newValue))
      }
    }
    chrome.storage.onChanged.addListener(handler)
    return () => chrome.storage.onChanged.removeListener(handler)
  }, [])

  // initTheme's storage listener applies the change to the document.
  const setTheme = useCallback((value: ThemePreference) => {
    setThemeRaw(value)
    chrome.storage.local.set({ [THEME_STORAGE_KEY]: value })
  }, [])

  return { theme, setTheme }
}
