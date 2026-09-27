// src/components/TooltipLayer.tsx
import { useEffect, useLayoutEffect, useRef, useState } from 'react'

const SHOW_DELAY_MS = 80
const GAP = 6
const EDGE = 6

function tooltipTarget(node: EventTarget | null): HTMLElement | null {
  return node instanceof Element ? node.closest<HTMLElement>('[data-tooltip]') : null
}

/**
 * Fast replacement for native `title` tooltips, whose delay a page cannot change.
 * Shows the `data-tooltip` text of whichever element is hovered or keyboard-focused.
 * Uses fixed positioning so scrolling containers (like the task list) cannot clip it.
 * `data-tooltip` is visual only: give icon buttons an `aria-label` as well.
 */
export function TooltipLayer() {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  const tipRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let current: HTMLElement | null = null
    let timer: number | undefined

    const show = (el: HTMLElement) => {
      if (el === current) return
      current = el
      window.clearTimeout(timer)
      timer = window.setTimeout(() => setAnchor(el), SHOW_DELAY_MS)
    }
    const hide = () => {
      current = null
      window.clearTimeout(timer)
      setAnchor(null)
    }

    const onPointerOver = (e: PointerEvent) => {
      const el = tooltipTarget(e.target)
      if (el) show(el)
      else if (current) hide()
    }
    const onPointerOut = (e: PointerEvent) => {
      if (!e.relatedTarget) hide() // pointer left the page
    }
    const onFocusIn = (e: FocusEvent) => {
      const el = tooltipTarget(e.target)
      if (el?.matches(':focus-visible')) show(el)
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') hide()
    }

    document.addEventListener('pointerover', onPointerOver)
    document.addEventListener('pointerout', onPointerOut)
    document.addEventListener('focusin', onFocusIn)
    document.addEventListener('focusout', hide)
    // Clicking may remove or move the anchor, and scrolling moves it.
    document.addEventListener('pointerdown', hide)
    document.addEventListener('scroll', hide, true)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('pointerover', onPointerOver)
      document.removeEventListener('pointerout', onPointerOut)
      document.removeEventListener('focusin', onFocusIn)
      document.removeEventListener('focusout', hide)
      document.removeEventListener('pointerdown', hide)
      document.removeEventListener('scroll', hide, true)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [])

  // Position before paint: centred under the anchor, flipped above near the
  // bottom edge, and clamped so it never runs outside the popup.
  useLayoutEffect(() => {
    const tip = tipRef.current
    if (!anchor || !tip) return
    const a = anchor.getBoundingClientRect()
    const viewportWidth = document.documentElement.clientWidth
    const viewportHeight = document.documentElement.clientHeight
    const left = Math.max(
      EDGE,
      Math.min(a.left + a.width / 2 - tip.offsetWidth / 2, viewportWidth - tip.offsetWidth - EDGE),
    )
    const fitsBelow = a.bottom + GAP + tip.offsetHeight <= viewportHeight - EDGE
    const top = fitsBelow ? a.bottom + GAP : a.top - GAP - tip.offsetHeight
    tip.style.left = `${left}px`
    tip.style.top = `${top}px`
  }, [anchor])

  if (!anchor?.isConnected) return null
  return (
    <div ref={tipRef} className="tooltip" role="tooltip">
      {anchor.dataset.tooltip}
    </div>
  )
}
