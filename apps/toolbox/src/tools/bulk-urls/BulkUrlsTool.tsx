import { useMemo, useState } from 'react'
import { CopyButton } from '../../components/CopyButton'
import { InputArea } from '../../components/InputArea'
import { OutputPreview } from '../../components/OutputPreview'
import { StatusMessage } from '../../components/StatusMessage'
import { formatUrlList, parseUrlList } from '../../lib/urlList'
import './bulk-urls.css'

// Output is "- <url>", not [label](url), so formatMarkdownLink does not apply.
export function BulkUrlsTool() {
  const [input, setInput] = useState('')
  const [format, setFormat] = useState<'lines' | 'markdown'>('lines')
  const [removeTracking, setRemoveTracking] = useState(false)
  const result = useMemo(() => parseUrlList(input, { removeTracking }), [input, removeTracking])
  const output = formatUrlList(result.urls, format)
  const hasInput = input.trim() !== ''

  return (
    <>
      <InputArea label="URLs" value={input} onChange={setInput} />
      <fieldset className="bulk-urls-options">
        <legend>Output format</legend>
        <label className="radio-row">
          <input
            type="radio"
            name="bulk-urls-format"
            checked={format === 'lines'}
            onChange={() => setFormat('lines')}
          />
          One URL per line
        </label>
        <label className="radio-row">
          <input
            type="radio"
            name="bulk-urls-format"
            checked={format === 'markdown'}
            onChange={() => setFormat('markdown')}
          />
          Markdown list
        </label>
        <label className="radio-row">
          <input
            type="checkbox"
            checked={removeTracking}
            onChange={(event) => setRemoveTracking(event.target.checked)}
          />
          Remove tracking parameters
        </label>
      </fieldset>
      {!hasInput && (
        <p className="hint">Paste URLs, Markdown links, or a list separated by spaces or lines.</p>
      )}
      {hasInput && (
        <p className="bulk-urls-counts">
          {result.urls.length} valid, {result.duplicates} duplicates removed,{' '}
          {result.invalid.length} invalid
          {result.skipped > 0 ? `, ${result.skipped} skipped` : ''}
        </p>
      )}
      {result.skipped > 0 && (
        <StatusMessage tone="error">
          Only the first 5,000 items were processed; {result.skipped} were skipped.
        </StatusMessage>
      )}
      {result.invalid.length > 0 && (
        <ul className="bulk-urls-invalid" aria-label="Invalid entries">
          {result.invalid.map((item, index) => (
            <li key={index}>
              {item.token} ({item.reason})
            </li>
          ))}
        </ul>
      )}
      {result.urls.length > 0 && <OutputPreview label="Copy preview" value={output} />}
      <CopyButton text={output} label="Copy URLs" disabled={result.urls.length === 0} />
    </>
  )
}
