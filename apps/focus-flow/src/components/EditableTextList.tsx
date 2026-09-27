import { Fragment, useState } from 'react'
import { ListTextInput } from './ListTextInput'

export function EditableTextList({
  items,
  onAdd,
  onEdit,
  onDelete,
  itemLabel,
  addLabel,
  addPlaceholder,
}: {
  items: string[]
  onAdd: (text: string) => void
  onEdit: (index: number, text: string) => void
  onDelete: (index: number) => void
  itemLabel: string
  addLabel: string
  addPlaceholder: string
}) {
  const [text, setText] = useState('')
  const [editingIndex, setEditingIndex] = useState<number | null>(null)
  const [draft, setDraft] = useState('')

  return (
    <div className="pattern-list">
      <form
        onSubmit={(event) => {
          event.preventDefault()
          if (!text.trim()) return
          onAdd(text.trim())
          setText('')
        }}
      >
        <div className="task-item parking-capture">
          <ListTextInput
            aria-label={addLabel}
            placeholder={addPlaceholder}
            value={text}
            spellCheck={false}
            onChange={(event) => setText(event.target.value)}
          />
        </div>
      </form>
      <div className="task-list pattern-list-items">
        {items.map((item, index) => (
          <form
            className="task-item"
            key={index}
            onSubmit={(event) => {
              event.preventDefault()
              if (!draft.trim()) return
              onEdit(index, draft.trim())
              setEditingIndex(null)
            }}
          >
            {editingIndex === index ? (
              <Fragment key="editing">
                <ListTextInput
                  aria-label={`Edit ${itemLabel}`}
                  value={draft}
                  autoFocus
                  spellCheck={false}
                  onChange={(event) => setDraft(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Escape') setEditingIndex(null)
                  }}
                />
                <button
                  className="icon-btn"
                  type="button"
                  aria-label="Cancel edit"
                  data-tooltip="Cancel edit and restore original text"
                  onClick={() => setEditingIndex(null)}
                >
                  ↺
                </button>
              </Fragment>
            ) : (
              <Fragment key="viewing">
                <span className="parking-text">{item}</span>
                <button
                  className="icon-btn"
                  type="button"
                  data-tooltip={`Edit ${itemLabel}`}
                  aria-label={`Edit ${item}`}
                  onClick={() => {
                    setEditingIndex(index)
                    setDraft(item)
                  }}
                >
                  ✎
                </button>
                <button
                  className="icon-btn danger"
                  type="button"
                  data-tooltip={`Delete ${itemLabel}`}
                  aria-label={`Delete ${item}`}
                  onClick={() => onDelete(index)}
                >
                  🗑
                </button>
              </Fragment>
            )}
          </form>
        ))}
      </div>
    </div>
  )
}
