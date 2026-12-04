import { useEffect, useState } from 'react'
import { getCurrentPage } from '../lib/currentPage'
import type { CurrentPage } from '../lib/pageLink'

// Side-panel tools follow the active tab: re-read it when the user switches
// tabs, a tab navigates or finishes loading, or the panel regains focus.
export function useCurrentPage() {
  const [page, setPage] = useState<CurrentPage | null>(null)
  const [loadError, setLoadError] = useState('')

  useEffect(() => {
    let active = true
    let request = 0
    const refresh = () => {
      const current = ++request
      setPage(null)
      setLoadError('')
      getCurrentPage().then(
        (value) => {
          if (active && current === request) setPage(value)
        },
        (error: unknown) => {
          if (active && current === request)
            setLoadError(
              error instanceof Error ? error.message : 'Unable to read the current page.',
            )
        },
      )
    }
    const updated = (_id: number, change: chrome.tabs.TabChangeInfo) => {
      if (change.url || change.status === 'complete') refresh()
    }
    refresh()
    chrome.tabs.onActivated.addListener(refresh)
    chrome.tabs.onUpdated.addListener(updated)
    window.addEventListener('focus', refresh)
    return () => {
      active = false
      chrome.tabs.onActivated.removeListener(refresh)
      chrome.tabs.onUpdated.removeListener(updated)
      window.removeEventListener('focus', refresh)
    }
  }, [])

  return { page, loadError }
}
