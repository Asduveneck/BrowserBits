import type { ReactNode } from 'react'

// Errors are announced immediately as alerts; other tones politely as status.
export function StatusMessage({
  tone,
  children,
}: {
  tone: 'info' | 'success' | 'error'
  children: ReactNode
}) {
  return (
    <p className={`status status-${tone}`} role={tone === 'error' ? 'alert' : 'status'}>
      {children}
    </p>
  )
}
