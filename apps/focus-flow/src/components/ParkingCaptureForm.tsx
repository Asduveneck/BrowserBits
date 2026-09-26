import { useState } from 'react'
import { saveParking } from '../hooks/useParking'
import { ListTextInput } from './ListTextInput'

export function ParkingCaptureForm({
  onSaved,
  autoFocus = false,
}: {
  onSaved?: () => void
  autoFocus?: boolean
}) {
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  return (
    <form
      onSubmit={async (event) => {
        event.preventDefault()
        if (!text.trim() || busy) return
        setBusy(true)
        try {
          await saveParking({ type: 'PARKING_ADD', text })
          setText('')
          setError('')
          onSaved?.()
        } catch {
          setError('Could not save. Please try again.')
        } finally {
          setBusy(false)
        }
      }}
    >
      <div className="task-item parking-capture">
        <ListTextInput
          aria-label="New parking item"
          placeholder="Look at this later… Enter to add"
          value={text}
          onChange={(event) => setText(event.target.value)}
          autoFocus={autoFocus}
          readOnly={busy}
        />
        {busy && <span role="status">Saving…</span>}
      </div>
      {error && <p role="alert">{error}</p>}
    </form>
  )
}
