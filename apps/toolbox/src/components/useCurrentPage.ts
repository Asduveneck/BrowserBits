import { useEffect, useState } from 'react'
import { getCurrentPage } from '../lib/currentPage'
import type { CurrentPage } from '../lib/pageLink'
import {
  hasTabAccess,
  onTabAccessChange,
  removeTabAccess,
  requestTabAccess,
} from '../platform/tabAccess'

export type CurrentPageState = ReturnType<typeof useCurrentPage>

// Side-panel tools follow the active tab: re-read it when the user switches
// tabs, a tab navigates or finishes loading, the panel regains focus, or the
// optional tab access is granted or removed.
export function useCurrentPage() {
  const [page, setPage] = useState<CurrentPage | null>(null)
  const [loadError, setLoadError] = useState('')
  // undefined while unknown, so no prompt flashes before the check finishes.
  const [followsTabs, setFollowsTabs] = useState<boolean>()
  const [accessError, setAccessError] = useState('')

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
    const checkAccess = () => {
      hasTabAccess().then(
        (granted) => {
          if (active) setFollowsTabs(granted)
        },
        () => {
          if (active) setFollowsTabs(false)
        },
      )
    }
    const accessChanged = () => {
      checkAccess()
      refresh()
    }
    const updated = (_id: number, change: chrome.tabs.TabChangeInfo) => {
      if (change.url || change.status === 'complete') refresh()
    }
    refresh()
    checkAccess()
    chrome.tabs.onActivated.addListener(refresh)
    chrome.tabs.onUpdated.addListener(updated)
    window.addEventListener('focus', refresh)
    const stopAccessListener = onTabAccessChange(accessChanged)
    return () => {
      active = false
      chrome.tabs.onActivated.removeListener(refresh)
      chrome.tabs.onUpdated.removeListener(updated)
      window.removeEventListener('focus', refresh)
      stopAccessListener()
    }
  }, [])

  // Both run from a click. The permission listeners above refresh the page.
  function followTabs() {
    setAccessError('')
    requestTabAccess().then(
      (granted) => {
        if (!granted)
          setAccessError('Permission not granted. Open the Toolbox popup on a tab to read it.')
      },
      () => setAccessError('Could not request tab access. Please try again.'),
    )
  }
  function stopFollowingTabs() {
    setAccessError('')
    removeTabAccess().catch(() => setAccessError('Could not remove tab access. Please try again.'))
  }

  return { page, loadError, followsTabs, accessError, followTabs, stopFollowingTabs }
}
