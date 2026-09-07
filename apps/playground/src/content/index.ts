/**
 * showIndicator is injected directly into the active page via
 * chrome.scripting.executeScript from the popup.
 *
 * Constraints:
 * - Must be self-contained: no imports, no closures over module scope.
 * - Only receives data through the args array passed by executeScript.
 * - DOM globals (document, setTimeout) are available because the function
 *   runs in the page's isolated world.
 */
export function showIndicator(value: number): void {
  const existing = document.getElementById('browserbits-indicator')
  existing?.remove()

  const el = document.createElement('div')
  el.id = 'browserbits-indicator'
  el.style.cssText = [
    'position:fixed',
    'bottom:20px',
    'right:20px',
    'background:#4f46e5',
    'color:#fff',
    'padding:8px 16px',
    'border-radius:8px',
    'font-family:sans-serif',
    'font-size:14px',
    'z-index:2147483647',
    'box-shadow:0 4px 12px rgba(0,0,0,.3)',
  ].join(';')
  el.textContent = `BrowserBits: ${value}`
  document.body.appendChild(el)

  setTimeout(() => el.remove(), 3000)
}
