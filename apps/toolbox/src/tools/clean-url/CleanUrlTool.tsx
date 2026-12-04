import { useState } from 'react'
import { CopyButton } from '../../components/CopyButton'
import { CurrentPageCard } from '../../components/CurrentPageCard'
import { OutputPreview } from '../../components/OutputPreview'
import { useCurrentPage } from '../../components/useCurrentPage'
import { formatPage } from '../../lib/pageLink'
import './clean-url.css'

// Reference tool for Wave 1 lanes: state lives in the component, the pure
// transform comes from src/lib/, and the shared components show the exact
// output and perform the copy only on an explicit click.
export function CleanUrlTool() {
  const { page, loadError } = useCurrentPage()
  const [format, setFormat] = useState<'url' | 'markdown'>('url')
  const output = page ? formatPage(page, format, true) : ''

  return (
    <>
      <CurrentPageCard page={page} loadError={loadError} />
      <fieldset>
        <legend>Copy format</legend>
        <label className="radio-row">
          <input
            type="radio"
            name="clean-url-format"
            checked={format === 'url'}
            onChange={() => setFormat('url')}
          />
          URL only
        </label>
        <label className="radio-row">
          <input
            type="radio"
            name="clean-url-format"
            checked={format === 'markdown'}
            onChange={() => setFormat('markdown')}
          />
          Markdown link
        </label>
      </fieldset>
      <p className="clean-url-note">
        Removes known tracking IDs and utm_* parameters. Other parameters and #anchors are
        preserved.
      </p>
      {page && <OutputPreview label="Copy preview" value={output} />}
      <CopyButton text={output} label="Copy clean link" disabled={!page} />
    </>
  )
}
