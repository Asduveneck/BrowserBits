// src/initTheme.ts
import { applyThemePreference, parseThemePreference } from './lib/theme'

export const THEME_STORAGE_KEY = 'themePreference'

// chrome.storage is the source of truth; localStorage mirrors it so pages can
// apply the theme synchronously before first paint (no flash on popup open).
function readCachedPreference() {
  try {
    return parseThemePreference(localStorage.getItem(THEME_STORAGE_KEY))
  } catch {
    return 'system'
  }
}

function cachePreference(value: string) {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, value)
  } catch {
    // Cache is best-effort; chrome.storage still applies the theme.
  }
}

function apply(value: unknown) {
  const preference = parseThemePreference(value)
  applyThemePreference(document.documentElement, preference)
  cachePreference(preference)
}

// Call once per page entry point, before rendering.
export function initTheme() {
  applyThemePreference(document.documentElement, readCachedPreference())

  chrome.storage.local.get(THEME_STORAGE_KEY, (d) => apply(d[THEME_STORAGE_KEY]))
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && THEME_STORAGE_KEY in changes) {
      apply(changes[THEME_STORAGE_KEY].newValue)
    }
  })
}
