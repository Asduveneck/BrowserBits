import { useState } from 'react'
import { CopyButton } from '../../components/CopyButton'
import { InputArea } from '../../components/InputArea'
import { OutputPreview } from '../../components/OutputPreview'
import { StatusMessage } from '../../components/StatusMessage'
import {
  decodeBase64,
  decodeUrlComponent,
  encodeBase64,
  encodeUrlComponent,
  type EncodeResult,
} from '../../lib/encoding'
import { inputLengthError } from '../../lib/inputLimit'
import './encode.css'

type Format = 'url' | 'base64'
type Direction = 'encode' | 'decode'

function convert(
  input: string,
  format: Format,
  direction: Direction,
  urlSafe: boolean,
): EncodeResult {
  if (format === 'url') {
    return direction === 'encode' ? encodeUrlComponent(input) : decodeUrlComponent(input)
  }
  return direction === 'encode' ? encodeBase64(input, urlSafe) : decodeBase64(input)
}

export function EncodeTool() {
  const [format, setFormat] = useState<Format>('url')
  const [direction, setDirection] = useState<Direction>('encode')
  const [urlSafe, setUrlSafe] = useState(false)
  const [input, setInput] = useState('')
  const [swapError, setSwapError] = useState('')

  const result = input ? convert(input, format, direction, urlSafe) : null

  const swap = () => {
    if (!result || !result.ok) return
    const message = inputLengthError(result.output)
    setSwapError(message)
    if (message) return
    setInput(result.output)
    setDirection(direction === 'encode' ? 'decode' : 'encode')
  }

  return (
    <>
      <fieldset>
        <legend>Format</legend>
        <label className="radio-row">
          <input
            type="radio"
            name="encode-format"
            checked={format === 'url'}
            onChange={() => setFormat('url')}
          />
          URL component
        </label>
        <label className="radio-row">
          <input
            type="radio"
            name="encode-format"
            checked={format === 'base64'}
            onChange={() => setFormat('base64')}
          />
          Base64
        </label>
      </fieldset>
      <fieldset>
        <legend>Direction</legend>
        <label className="radio-row">
          <input
            type="radio"
            name="encode-direction"
            checked={direction === 'encode'}
            onChange={() => setDirection('encode')}
          />
          Encode
        </label>
        <label className="radio-row">
          <input
            type="radio"
            name="encode-direction"
            checked={direction === 'decode'}
            onChange={() => setDirection('decode')}
          />
          Decode
        </label>
      </fieldset>
      {format === 'base64' && direction === 'encode' && (
        <label className="radio-row">
          <input type="checkbox" checked={urlSafe} onChange={(e) => setUrlSafe(e.target.checked)} />
          URL-safe alphabet (- and _, no padding)
        </label>
      )}
      <InputArea
        label="Input"
        value={input}
        onChange={(value) => {
          setSwapError('')
          setInput(value)
        }}
      />
      {swapError && <StatusMessage tone="error">{swapError}</StatusMessage>}
      {!result && <p className="hint">Paste text to {direction} it.</p>}
      {result && !result.ok && <StatusMessage tone="error">{result.message}</StatusMessage>}
      {result?.ok && <OutputPreview label="Output" value={result.output} />}
      <div className="encode-actions">
        <CopyButton
          text={result?.ok ? result.output : ''}
          label="Copy output"
          disabled={!result?.ok}
        />
        <button type="button" className="encode-swap" onClick={swap} disabled={!result?.ok}>
          Swap
        </button>
      </div>
    </>
  )
}
