import { useEffect, useRef, useState } from 'react'
import { AppearanceSettings } from '../components/AppearanceSettings'
import { SurfaceHeader } from '../components/SurfaceHeader'
import { useTheme } from '../components/useTheme'
import { copyPage } from '../lib/clipboard'
import { getCurrentPage } from '../lib/currentPage'
import type { CopyFormat, CurrentPage } from '../lib/pageLink'
import { openWorkspace } from '../platform/openWorkspace'
import { QuickActions } from './QuickActions'

export function App() {
  const [page, setPage] = useState<CurrentPage | null>(null)
  const [loadError, setLoadError] = useState('')
  const [actionError, setActionError] = useState('')
  const [copied, setCopied] = useState(false)
  const [settings, setSettings] = useState(false)
  const [copying, setCopying] = useState(false)
  const { theme, changeTheme, themeError } = useTheme()
  const [windowId, setWindowId] = useState<number>()
  const feedbackTimer = useRef<ReturnType<typeof setTimeout>>()

  useEffect(() => {
    let active = true
    getCurrentPage().then(
      (value) => {
        if (active) setPage(value)
      },
      (error: unknown) => {
        if (active)
          setLoadError(error instanceof Error ? error.message : 'Unable to read the current page.')
      },
    )
    void chrome.windows.getCurrent().then(
      (window) => {
        if (active) setWindowId(window.id)
      },
      () => {
        if (active) setActionError('Could not identify the current browser window.')
      },
    )
    return () => {
      active = false
      clearTimeout(feedbackTimer.current)
    }
  }, [])

  async function copy(copyFormat: CopyFormat, cleanup: boolean) {
    if (!page || copying) return
    clearTimeout(feedbackTimer.current)
    setCopied(false)
    setActionError('')
    setCopying(true)
    try {
      await copyPage(page, copyFormat, cleanup)
      setCopied(true)
      feedbackTimer.current = setTimeout(() => setCopied(false), 2000)
    } catch {
      setActionError('Could not copy to the clipboard. Please try again.')
    } finally {
      setCopying(false)
    }
  }

  function openPanel() {
    // Call directly from the click to retain Chrome's user gesture.
    if (windowId === undefined) return
    void openWorkspace(windowId).then(
      () => window.close(),
      () => setActionError('Could not open the side panel. Please try again.'),
    )
  }

  return (
    <main>
      <SurfaceHeader settings={settings} onToggleSettings={() => setSettings(!settings)} />
      {settings ? (
        <AppearanceSettings
          theme={theme}
          changeTheme={changeTheme}
          themeError={themeError}
          onDone={() => setSettings(false)}
        />
      ) : (
        <QuickActions
          page={page}
          loadError={loadError}
          copying={copying}
          copied={copied}
          onCopy={copy}
          onOpenPanel={openPanel}
          canOpenPanel={windowId !== undefined}
        />
      )}
      {actionError && <p role="alert">{actionError}</p>}
      <footer>
        <span>Small tools. Less friction.</span>
        <span>Toolbox</span>
      </footer>
    </main>
  )
}
