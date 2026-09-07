import type { ButtonHTMLAttributes, CSSProperties } from 'react'

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary'
}

const base: CSSProperties = {
  padding: '6px 14px',
  borderRadius: 6,
  border: '1px solid transparent',
  cursor: 'pointer',
  fontSize: 13,
  fontFamily: 'sans-serif',
  fontWeight: 500,
  lineHeight: 1.5,
}

const variants: Record<string, CSSProperties> = {
  primary: { background: '#4f46e5', color: '#fff', borderColor: '#4f46e5' },
  secondary: { background: '#fff', color: '#374151', borderColor: '#d1d5db' },
}

export function Button({ variant = 'primary', style, ...props }: ButtonProps) {
  return <button style={{ ...base, ...variants[variant], ...style }} {...props} />
}
