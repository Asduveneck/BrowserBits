import { useId } from 'react'

// Shows the exact text a copy or open action will use. React renders it as a
// text node, never HTML; whitespace and line breaks are preserved.
export function OutputPreview({ label, value }: { label: string; value: string }) {
  const id = useId()
  return (
    <div className="output-preview">
      <span className="eyebrow" id={id}>
        {label}
      </span>
      {/* Focusable so keyboard users can scroll long output. */}
      <pre aria-labelledby={id} tabIndex={0}>
        {value}
      </pre>
    </div>
  )
}
