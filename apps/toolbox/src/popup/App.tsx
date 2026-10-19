import { useEffect, useRef, useState } from 'react'
import { getCurrentPage } from '../lib/currentPage'
import { copyPage, type CopyFormat } from '../lib/clipboard'
import { formatMarkdownLink, pageTitle, type CurrentPage } from '../lib/pageLink'
import { removeTrackingParameters } from '../lib/tracking'
import { Icon } from './Icon'
import { QuickActions } from './QuickActions'
import { useTheme, type Theme } from './useTheme'
import './popup.css'

const isPanel = location.pathname.includes('/sidepanel/')
if (isPanel) document.documentElement.classList.add('sidepanel')

export function App() {
  const [page, setPage] = useState<CurrentPage | null>(null)
  const [loadError, setLoadError] = useState('')
  const [actionError, setActionError] = useState('')
  const [copied, setCopied] = useState(false)
  const [tool, setTool] = useState<'copy' | 'clean'>('copy')
  const [settings, setSettings] = useState(false)
  const [format, setFormat] = useState<CopyFormat>('url')
  const [removeTracking, setRemoveTracking] = useState(false)
  const [copying, setCopying] = useState(false)
  const { theme, changeTheme, themeError } = useTheme()
  const [windowId, setWindowId] = useState<number>()
  const feedbackTimer = useRef<ReturnType<typeof setTimeout>>()

  useEffect(() => {
    let active = true
    let request = 0
    const refresh = () => {
      const current = ++request
      setPage(null)
      setLoadError('')
      setCopied(false)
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
    refresh()
    void chrome.windows.getCurrent().then(
      (window) => {
        if (active) setWindowId(window.id)
      },
      () => {
        if (active) setActionError('Could not identify the current browser window.')
      },
    )
    const updated = (_id: number, change: chrome.tabs.TabChangeInfo) => {
      if (change.url || change.status === 'complete') refresh()
    }
    if (isPanel) {
      chrome.tabs.onActivated.addListener(refresh)
      chrome.tabs.onUpdated.addListener(updated)
      window.addEventListener('focus', refresh)
    }
    return () => {
      active = false
      clearTimeout(feedbackTimer.current)
      if (isPanel) {
        chrome.tabs.onActivated.removeListener(refresh)
        chrome.tabs.onUpdated.removeListener(updated)
        window.removeEventListener('focus', refresh)
      }
    }
  }, [])

  const clean = tool === 'clean' || removeTracking
  const previewPage = page && clean ? { ...page, url: removeTrackingParameters(page.url) } : page
  const preview = previewPage
    ? format === 'markdown'
      ? formatMarkdownLink(previewPage)
      : previewPage.url
    : ''

  async function copy(copyFormat: CopyFormat = format, cleanup = clean) {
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
    void chrome.sidePanel.open({ windowId }).then(
      () => window.close(),
      () => setActionError('Could not open the side panel. Please try again.'),
    )
  }

  return (
    <main>
      <header className="header">
        <div className="brand">
          <Icon name="grid" />
          <h1>
            BrowserBits <span>Toolbox</span>
          </h1>
        </div>
        <button
          className="icon-button"
          aria-label={settings ? 'Back to utilities' : 'Settings'}
          aria-pressed={settings}
          onClick={() => setSettings(!settings)}
        >
          <Icon name="settings" />
        </button>
      </header>
      {settings ? (
        <section aria-labelledby="settings-title">
          <div className="section-heading">
            <h2 id="settings-title">Settings</h2>
            <span className="badge">Appearance</span>
          </div>
          <p className="description">Make Toolbox feel at home.</p>
          <fieldset>
            <legend>Appearance</legend>
            <div className="theme-options">
              {(
                [
                  ['light', '☀', 'Day'],
                  ['dark', '☾', 'Night'],
                  ['system', '◐', 'System'],
                ] as const
              ).map(([value, icon, label]) => (
                <label
                  key={value}
                  className={theme === value ? 'theme-option active' : 'theme-option'}
                >
                  <input
                    type="radio"
                    name="theme"
                    value={value}
                    checked={theme === value}
                    onChange={() => void changeTheme(value as Theme)}
                  />
                  <span aria-hidden="true">{icon}</span>
                  {label}
                </label>
              ))}
            </div>
          </fieldset>
          <p className="hint">
            System follows your device’s appearance. Your choice is saved across Toolbox windows.
          </p>
          {themeError && <p role="alert">{themeError}</p>}
          <button className="primary" onClick={() => setSettings(false)}>
            Back to utilities
          </button>
        </section>
      ) : !isPanel ? (
        <QuickActions
          page={page}
          loadError={loadError}
          copying={copying}
          copied={copied}
          onCopy={copy}
          onOpenPanel={openPanel}
          canOpenPanel={windowId !== undefined}
        />
      ) : (
        <>
          <nav aria-label="Utilities">
            <label htmlFor="utility">Utility</label>
            <select
              id="utility"
              value={tool}
              onChange={(event) => {
                setTool(event.target.value as 'copy' | 'clean')
                setCopied(false)
                setActionError('')
              }}
            >
              <option value="copy">Copy page link</option>
              <option value="clean">Clean URL</option>
            </select>
          </nav>
          <section aria-labelledby="tool-title">
            <div className="section-heading">
              <h2 id="tool-title">{tool === 'clean' ? 'Clean URL' : 'Copy page link'}</h2>
              <span className="badge">Current tab</span>
            </div>
            <p className="description">
              {tool === 'clean'
                ? 'Leave known tracking parameters behind.'
                : 'A useful link, in the format you need.'}
            </p>
            <div className="page-card">
              <div className="page-card-heading">
                <Icon name="link" />
                <span>Current page</span>
              </div>
              {page ? (
                <>
                  <p className="page-title">{pageTitle(page)}</p>
                  <p className="page-url">{page.url}</p>
                </>
              ) : (
                <p className="empty-state" role="status">
                  {loadError || 'Reading current page…'}
                </p>
              )}
              {loadError && isPanel && (
                <p className="hint">
                  Open the Toolbox toolbar popup on this tab to grant page access, then return here.
                </p>
              )}
            </div>
            <fieldset>
              <legend>Copy format</legend>
              <label className="radio-row">
                <input
                  type="radio"
                  name="format"
                  checked={format === 'url'}
                  onChange={() => {
                    setFormat('url')
                    setCopied(false)
                  }}
                />
                URL only
              </label>
              <label className="radio-row">
                <input
                  type="radio"
                  name="format"
                  checked={format === 'markdown'}
                  onChange={() => {
                    setFormat('markdown')
                    setCopied(false)
                  }}
                />
                Markdown link <span className="subtle">Title + URL</span>
              </label>
            </fieldset>
            {tool === 'copy' ? (
              <label className="toggle-row">
                <span>
                  Remove tracking parameters
                  <small>Clean known tracking IDs, keep page anchors.</small>
                </span>
                <input
                  type="checkbox"
                  checked={removeTracking}
                  onChange={(event) => {
                    setRemoveTracking(event.target.checked)
                    setCopied(false)
                  }}
                />
              </label>
            ) : (
              <p className="hint">
                Removes known tracking IDs and utm_* parameters. Other parameters and #anchors are
                preserved.
              </p>
            )}
            {page && (
              <div className="preview">
                <span className="eyebrow">Copy preview</span>
                <p>{preview}</p>
              </div>
            )}
            <button className="primary" disabled={!page || copying} onClick={() => void copy()}>
              <Icon name="copy" />
              {copied
                ? 'Copied ✓'
                : copying
                  ? 'Copying…'
                  : tool === 'clean'
                    ? 'Copy clean link'
                    : format === 'url'
                      ? 'Copy URL'
                      : 'Copy Markdown'}
            </button>
            <div className="feedback" role="status">
              {copied ? 'Link copied to clipboard.' : ''}
            </div>
          </section>
        </>
      )}
      {actionError && <p role="alert">{actionError}</p>}
      <footer>
        <span>Small tools. Less friction.</span>
        <span>{isPanel ? 'Side panel' : 'Toolbox'}</span>
      </footer>
    </main>
  )
}
