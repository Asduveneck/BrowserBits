// src/components/Icon.tsx
const GLYPHS = {
  done: '✓',
  delegate: '↗',
  next: '⇥',
  unpin: '×',
} as const

export type IconName = keyof typeof GLYPHS

interface Props {
  name: IconName
  className?: string
}

export function Icon({ name, className }: Props) {
  return (
    <span className={className} aria-hidden="true">
      {GLYPHS[name]}
    </span>
  )
}
