import { useEffect, useRef, useState } from 'react'
import { Icon } from './Icon'
import { StatusMessage } from './StatusMessage'

type CopyState = 'idle' | 'copying' | 'copied' | 'failed'

// Writes `text` on a direct click. Success is shown only after the clipboard
// promise resolves; a failure shows an alert and the button stays enabled.
export function CopyButton({
  text,
  label,
  disabled = false,
}: {
  text: string
  label: string
  disabled?: boolean
}) {
  const [state, setState] = useState<CopyState>('idle')
  const timer = useRef<ReturnType<typeof setTimeout>>()

  // New text means earlier feedback no longer describes what would be copied.
  useEffect(() => {
    clearTimeout(timer.current)
    setState('idle')
  }, [text])
  useEffect(() => () => clearTimeout(timer.current), [])

  async function copy() {
    clearTimeout(timer.current)
    setState('copying')
    try {
      await navigator.clipboard.writeText(text)
      setState('copied')
      timer.current = setTimeout(() => setState('idle'), 2000)
    } catch {
      setState('failed')
    }
  }

  return (
    <>
      <button
        className="primary"
        disabled={disabled || state === 'copying'}
        onClick={() => void copy()}
      >
        <Icon name="copy" />
        {state === 'copied' ? 'Copied ✓' : state === 'copying' ? 'Copying…' : label}
      </button>
      <div className="feedback" role="status">
        {state === 'copied' ? 'Copied to clipboard.' : ''}
      </div>
      {state === 'failed' && (
        <StatusMessage tone="error">
          Could not copy to the clipboard. Please try again.
        </StatusMessage>
      )}
    </>
  )
}
