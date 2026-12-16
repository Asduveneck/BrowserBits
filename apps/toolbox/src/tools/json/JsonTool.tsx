import { useState } from 'react'
import { CopyButton } from '../../components/CopyButton'
import { InputArea } from '../../components/InputArea'
import { OutputPreview } from '../../components/OutputPreview'
import { StatusMessage } from '../../components/StatusMessage'
import { formatJson, type JsonStyle } from '../../lib/json'

const STYLES: { value: JsonStyle; label: string }[] = [
  { value: 2, label: '2 spaces' },
  { value: 4, label: '4 spaces' },
  { value: 'minify', label: 'Minify' },
]

export function JsonTool() {
  const [input, setInput] = useState('')
  const [style, setStyle] = useState<JsonStyle>(2)
  const result = formatJson(input, style)
  const isEmpty = input.trim() === ''

  return (
    <>
      <InputArea label="JSON" value={input} onChange={setInput} />
      <fieldset>
        <legend>Format</legend>
        {STYLES.map((option) => (
          <label key={String(option.value)} className="radio-row">
            <input
              type="radio"
              name="json-style"
              checked={style === option.value}
              onChange={() => setStyle(option.value)}
            />
            {option.label}
          </label>
        ))}
      </fieldset>
      {isEmpty && <StatusMessage tone="info">Paste JSON to format or validate it.</StatusMessage>}
      {!result.ok && (
        <StatusMessage tone="error">
          {result.message}
          {result.line !== undefined && result.column !== undefined
            ? ` (line ${result.line}, column ${result.column})`
            : ''}
        </StatusMessage>
      )}
      {result.ok && !isEmpty && (
        <>
          <p className="hint">
            Numbers and strings are kept exactly as written. Duplicate keys are not merged.
          </p>
          <OutputPreview label="Result" value={result.output} />
          <CopyButton text={result.output} label="Copy result" />
        </>
      )}
    </>
  )
}
