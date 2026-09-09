// src/components/SettingRow.tsx
import type { ReactNode } from 'react'

interface Props {
  label: string
  sub: ReactNode
  children: ReactNode
}

export default function SettingRow({ label, sub, children }: Props) {
  return (
    <div className="long-break-row">
      <div>
        <div className="toggle-lbl">{label}</div>
        <div className="toggle-sub">{sub}</div>
      </div>
      <div className="toggle-right">{children}</div>
    </div>
  )
}
