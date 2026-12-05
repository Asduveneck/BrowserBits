import { useId, useState } from 'react'
import { inputLengthError } from '../lib/inputLimit'
import { StatusMessage } from './StatusMessage'

// A labeled text input for pasted content. An edit that would exceed the
// 1,000,000-character cap is rejected: onChange is not called, the previous
// value stays, and an alert explains why. onChange receives the new text.
export function InputArea({
  label,
  value,
  onChange,
}: {
  label: string
  value: string
  onChange: (value: string) => void
}) {
  const id = useId()
  const [error, setError] = useState('')
  return (
    <div className="input-area">
      <label className="eyebrow" htmlFor={id}>
        {label}
      </label>
      <textarea
        id={id}
        value={value}
        spellCheck={false}
        onChange={(event) => {
          const message = inputLengthError(event.target.value)
          setError(message)
          if (!message) onChange(event.target.value)
        }}
      />
      {error && <StatusMessage tone="error">{error}</StatusMessage>}
    </div>
  )
}
