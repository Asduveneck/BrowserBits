import { useEffect, useState } from 'react'

export type Theme = 'system' | 'light' | 'dark'
const key = 'toolboxTheme'
export function parseTheme(value: unknown): Theme {
  return value === 'light' || value === 'dark' ? value : 'system'
}
function apply(theme: Theme) {
  document.documentElement.dataset.theme = theme
  try {
    localStorage.setItem(key, theme)
  } catch {
    /* The Chrome storage preference still works without the paint cache. */
  }
}
try {
  apply(parseTheme(localStorage.getItem(key)))
} catch {
  apply('system')
}

export function useTheme() {
  const [theme, setTheme] = useState<Theme>(() =>
    parseTheme(document.documentElement.dataset.theme),
  )
  const [themeError, setThemeError] = useState('')
  useEffect(() => {
    let active = true
    const update = (value: unknown) => {
      if (!active) return
      const next = parseTheme(value)
      apply(next)
      setTheme(next)
    }
    const changed = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
      if (area === 'local' && key in changes) update(changes[key].newValue)
    }
    chrome.storage.onChanged.addListener(changed)
    void chrome.storage.local.get(key).then(
      (values) => update(values[key]),
      () => {
        if (active) setThemeError('Could not load your appearance preference.')
      },
    )
    return () => {
      active = false
      chrome.storage.onChanged.removeListener(changed)
    }
  }, [])
  async function changeTheme(next: Theme) {
    try {
      await chrome.storage.local.set({ [key]: next })
      apply(next)
      setTheme(next)
      setThemeError('')
    } catch {
      setThemeError('Could not save your appearance preference. Please try again.')
    }
  }
  return { theme, changeTheme, themeError }
}
