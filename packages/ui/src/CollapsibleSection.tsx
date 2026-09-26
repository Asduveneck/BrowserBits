import { useId, useState } from 'react'
import type { ReactNode } from 'react'

export interface CollapsibleSectionProps {
  title: ReactNode
  summary?: ReactNode
  children: ReactNode
  defaultOpen?: boolean
  open?: boolean
  onOpenChange?: (open: boolean) => void
  className?: string
}

export function CollapsibleSection({
  title,
  summary,
  children,
  defaultOpen = false,
  open,
  onOpenChange,
  className,
}: CollapsibleSectionProps) {
  const contentId = useId()
  const [internalOpen, setInternalOpen] = useState(defaultOpen)
  const expanded = open ?? internalOpen

  const toggle = () => {
    const next = !expanded
    if (open === undefined) setInternalOpen(next)
    onOpenChange?.(next)
  }

  return (
    <section
      className={['bb-collapsible-section', className].filter(Boolean).join(' ')}
      data-state={expanded ? 'open' : 'closed'}
    >
      <button
        type="button"
        className="bb-collapsible-trigger"
        aria-expanded={expanded}
        aria-controls={contentId}
        onClick={toggle}
      >
        <span className="bb-collapsible-title">{title}</span>
        <span className="bb-collapsible-trailing">
          {summary && <span className="bb-collapsible-summary">{summary}</span>}
          <span className="bb-collapsible-chevron" aria-hidden="true">
            ›
          </span>
        </span>
      </button>
      <div id={contentId} className="bb-collapsible-content" hidden={!expanded}>
        {children}
      </div>
    </section>
  )
}
