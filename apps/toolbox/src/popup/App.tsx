import { useEffect, useRef, useState } from 'react'
import { Button } from '@browserbits/ui'
import { getCurrentPage } from '../lib/currentPage'
import { copyPage, type CopyFormat } from '../lib/clipboard'
import { pageTitle, type CurrentPage } from '../lib/pageLink'
import './popup.css'

export function App() {
  const [page, setPage] = useState<CurrentPage | null>(null)
  const [loadError, setLoadError] = useState('')
  const [copyError, setCopyError] = useState('')
  const [copied, setCopied] = useState<CopyFormat | null>(null)
  const [removeTracking, setRemoveTracking] = useState({ url: false, markdown: false })
  const [copying, setCopying] = useState(false)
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
    return () => {
      active = false
      clearTimeout(feedbackTimer.current)
    }
  }, [])

  async function copy(format: CopyFormat) {
    if (!page || copying) return
    clearTimeout(feedbackTimer.current)
    setCopied(null)
    setCopyError('')
    setCopying(true)
    try {
      await copyPage(page, format, removeTracking[format])
      setCopied(format)
      feedbackTimer.current = setTimeout(() => setCopied(null), 2000)
    } catch {
      setCopyError('Could not copy to the clipboard. Please try again.')
    } finally {
      setCopying(false)
    }
  }

  return (
    <main>
      <h1>Toolbox</h1>
      <section aria-labelledby="current-page">
        <h2 id="current-page">Current page</h2>
        {loadError ? (
          <p role="alert">{loadError}</p>
        ) : page ? (
          <>
            <p className="page-title">{pageTitle(page)}</p>
            <p className="page-url">{page.url}</p>
            <div className="actions">
              <div className="copy-method">
                <Button disabled={copying} onClick={() => void copy('url')}>
                  Copy URL
                </Button>
                <label>
                  <input
                    type="checkbox"
                    checked={removeTracking.url}
                    disabled={copying}
                    onChange={(event) => {
                      setRemoveTracking({ ...removeTracking, url: event.target.checked })
                      setCopied(null)
                    }}
                  />
                  Remove known tracking parameters
                </label>
              </div>
              <div className="copy-method">
                <Button
                  variant="secondary"
                  disabled={copying}
                  onClick={() => void copy('markdown')}
                >
                  Copy Markdown
                </Button>
                <label>
                  <input
                    type="checkbox"
                    checked={removeTracking.markdown}
                    disabled={copying}
                    onChange={(event) => {
                      setRemoveTracking({ ...removeTracking, markdown: event.target.checked })
                      setCopied(null)
                    }}
                  />
                  Remove known tracking parameters
                </label>
              </div>
            </div>
          </>
        ) : (
          <p role="status">Reading current page…</p>
        )}
        <p className="feedback" role="status">
          {copied ? 'Copied ✓' : ''}
        </p>
        {copyError && <p role="alert">{copyError}</p>}
      </section>
    </main>
  )
}
