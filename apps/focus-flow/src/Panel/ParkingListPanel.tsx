import { Fragment, useState } from 'react'
import { useParking } from '../hooks/useParking'
import { ListTextInput } from '../components/ListTextInput'
import { ParkingCaptureForm } from '../components/ParkingCaptureForm'

export function ParkingListPanel() {
  const { items, error, mutate } = useParking()
  const [editingId, setEditingId] = useState<string | null>(null)
  const [draft, setDraft] = useState('')
  const [busy, setBusy] = useState(false)

  return (
    <div className="panel">
      <div className="task-header">
        <span className="task-stats">{items.length} parked for later</span>
      </div>
      <ParkingCaptureForm />
      {error && <p role="alert">{error}</p>}
      <div className="task-list" aria-label="Parking lot">
        {items.map((item) => (
          <form
            className="task-item"
            key={item.id}
            onSubmit={async (event) => {
              event.preventDefault()
              if (busy || !draft.trim()) return
              setBusy(true)
              if (await mutate({ type: 'PARKING_EDIT', id: item.id, text: draft.trim() }))
                setEditingId(null)
              setBusy(false)
            }}
          >
            {editingId === item.id ? (
              <Fragment key="editing">
                <ListTextInput
                  aria-label="Edit parking item"
                  value={draft}
                  readOnly={busy}
                  autoFocus
                  onChange={(event) => setDraft(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Escape') setEditingId(null)
                  }}
                />
                {busy && <span role="status">Saving…</span>}
                <button
                  className="icon-btn"
                  type="button"
                  aria-label="Cancel edit"
                  data-tooltip="Cancel edit and restore original text"
                  onClick={() => setEditingId(null)}
                >
                  ↺
                </button>
              </Fragment>
            ) : (
              <Fragment key="viewing">
                <span className="parking-text">{item.text}</span>
                <button
                  className="icon-btn"
                  type="button"
                  data-tooltip="Edit parking item"
                  aria-label={`Edit ${item.text}`}
                  onClick={() => {
                    setEditingId(item.id)
                    setDraft(item.text)
                  }}
                >
                  ✎
                </button>
                <button
                  className="icon-btn"
                  type="button"
                  data-tooltip="Promote to bottom of tasks"
                  aria-label={`Promote ${item.text} to task`}
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true)
                    await mutate({ type: 'PARKING_PROMOTE', id: item.id })
                    setBusy(false)
                  }}
                >
                  ↓
                </button>
                <button
                  className="icon-btn danger"
                  type="button"
                  data-tooltip="Delete parking item"
                  aria-label={`Delete ${item.text}`}
                  disabled={busy}
                  onClick={() => void mutate({ type: 'PARKING_DELETE', id: item.id })}
                >
                  🗑
                </button>
              </Fragment>
            )}
          </form>
        ))}
        {items.length === 0 && (
          <p className="task-hints">Capture a distraction and return to your session.</p>
        )}
      </div>
      <div className="task-hints">
        <span>Enter = confirm</span>
        <span>Esc = cancel edit</span>
        <span>✎ edit</span>
        <span>↓ move to bottom of tasks</span>
      </div>
    </div>
  )
}
