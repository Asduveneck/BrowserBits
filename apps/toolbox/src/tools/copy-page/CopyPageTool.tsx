import { useState } from 'react'
import { CopyButton } from '../../components/CopyButton'
import { CurrentPageCard } from '../../components/CurrentPageCard'
import { OutputPreview } from '../../components/OutputPreview'
import { useCurrentPage } from '../../components/useCurrentPage'
import { formatPage, type CopyFormat } from '../../lib/pageLink'
import './copy-page.css'

const formats: { value: CopyFormat; label: string; hint: string; button: string }[] = [
  { value: 'url', label: 'URL only', hint: '', button: 'Copy URL' },
  { value: 'markdown', label: 'Markdown link', hint: '[Title](URL)', button: 'Copy Markdown' },
  { value: 'title-url', label: 'Title + URL', hint: 'Two lines', button: 'Copy title + URL' },
]

export function CopyPageTool() {
  const { page, loadError } = useCurrentPage()
  const [format, setFormat] = useState<CopyFormat>('url')
  const [removeTracking, setRemoveTracking] = useState(false)
  const output = page ? formatPage(page, format, removeTracking) : ''
  const selected = formats.find((option) => option.value === format) ?? formats[0]

  return (
    <>
      <CurrentPageCard page={page} loadError={loadError} />
      <fieldset>
        <legend>Copy format</legend>
        {formats.map((option) => (
          <label key={option.value} className="radio-row">
            <input
              type="radio"
              name="copy-page-format"
              checked={format === option.value}
              onChange={() => setFormat(option.value)}
            />
            {option.label}
            {option.hint && <span className="copy-page-hint">{option.hint}</span>}
          </label>
        ))}
      </fieldset>
      <label className="copy-page-toggle">
        <span>
          Remove tracking parameters
          <small>Clean known tracking IDs, keep page anchors.</small>
        </span>
        <input
          type="checkbox"
          checked={removeTracking}
          onChange={(event) => setRemoveTracking(event.target.checked)}
        />
      </label>
      {page && <OutputPreview label="Copy preview" value={output} />}
      <CopyButton text={output} label={selected.button} disabled={!page} />
    </>
  )
}
