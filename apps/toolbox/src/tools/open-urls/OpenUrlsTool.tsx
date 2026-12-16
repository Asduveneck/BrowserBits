import { useMemo, useRef, useState } from 'react'
import { InputArea } from '../../components/InputArea'
import { OutputPreview } from '../../components/OutputPreview'
import { StatusMessage } from '../../components/StatusMessage'
import { parseUrlList } from '../../lib/urlList'
import { openTabs } from '../../platform/openTabs'
import './open-urls.css'

const MAX_TABS = 50

export function OpenUrlsTool() {
  const [input, setInput] = useState('')
  const [error, setError] = useState('')
  const [opened, setOpened] = useState(0)
  const dialog = useRef<HTMLDialogElement>(null)
  const result = useMemo(() => parseUrlList(input), [input])
  const count = result.urls.length
  const tooMany = count > MAX_TABS
  const hasInput = input.trim() !== ''

  async function confirm() {
    dialog.current?.close()
    setError('')
    setOpened(0)
    try {
      await openTabs(result.urls)
      setOpened(count)
    } catch (cause) {
      setError(`Could not open the tabs: ${cause instanceof Error ? cause.message : String(cause)}`)
    }
  }

  return (
    <>
      <InputArea
        label="URLs"
        value={input}
        onChange={(value) => {
          setInput(value)
          setError('')
          setOpened(0)
        }}
      />
      {!hasInput && (
        <p className="hint">Paste URLs, Markdown links, or a list separated by spaces or lines.</p>
      )}
      {hasInput && (
        <p className="open-urls-counts">
          {count} to open, {result.duplicates} duplicates removed, {result.invalid.length} invalid
          {result.skipped > 0 ? `, ${result.skipped} skipped (limit 5,000)` : ''}
        </p>
      )}
      {result.invalid.length > 0 && (
        <p className="hint">
          Invalid: {result.invalid.map((item) => `${item.token} (${item.reason})`).join(', ')}
        </p>
      )}
      {count > 0 && <OutputPreview label="Will open" value={result.urls.join('\n')} />}
      {tooMany && (
        <StatusMessage tone="error">
          {count} URLs is more than the {MAX_TABS}-tab limit. Remove some to continue.
        </StatusMessage>
      )}
      {error && <StatusMessage tone="error">{error}</StatusMessage>}
      {opened > 0 && (
        <StatusMessage tone="success">Opened {opened} tabs in a new window.</StatusMessage>
      )}
      <button
        type="button"
        className="primary"
        disabled={count === 0 || tooMany}
        onClick={() => dialog.current?.showModal()}
      >
        Open {count} {count === 1 ? 'tab' : 'tabs'}
      </button>
      <dialog ref={dialog} className="open-urls-dialog" aria-labelledby="open-urls-title">
        <h3 id="open-urls-title">
          Open {count} {count === 1 ? 'tab' : 'tabs'} in a new window?
        </h3>
        <div className="open-urls-actions">
          <button type="button" onClick={() => dialog.current?.close()}>
            Cancel
          </button>
          <button type="button" className="open-urls-confirm" onClick={() => void confirm()}>
            Open {count} {count === 1 ? 'tab' : 'tabs'}
          </button>
        </div>
      </dialog>
    </>
  )
}
