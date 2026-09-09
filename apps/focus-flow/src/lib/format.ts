// src/lib/format.ts

export function fmt(s: number) {
  if (s < 0) {
    const abs = Math.abs(s)
    const m = Math.floor(abs / 60)
    const sec = abs % 60
    return `+${m}:${sec.toString().padStart(2, '0')}`
  }
  const m = Math.floor(s / 60)
  const sec = s % 60
  return `${m}:${sec.toString().padStart(2, '0')}`
}
