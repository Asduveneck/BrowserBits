import { useEffect, useState } from 'react'
import { sendBlocking } from '../../hooks/useBlocking'
import type { BlockedStatus } from '../../lib/blocking'

export function BlockedPage() {
  const [status, setStatus] = useState<BlockedStatus | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  // The fragment carries a raw URL; decoding it would corrupt escaped paths/queries.
  const destination = window.location.hash.slice(1)
  useEffect(() => {
    let active = true
    const refresh = async () => {
      try {
        const response = await sendBlocking({ type: 'EVALUATE_BLOCKED_URL', url: destination })
        if (active) {
          setStatus(response.blocked ?? null)
          setError(null)
        }
      } catch (error) {
        if (active) setError(String(error))
      }
    }
    void refresh()
    const interval = window.setInterval(() => void refresh(), 5000)
    return () => {
      active = false
      window.clearInterval(interval)
    }
  }, [destination])
  async function proceed() {
    setBusy(true)
    setError(null)
    try {
      await sendBlocking({ type: 'CONTINUE_BLOCKED_URL', url: destination })
    } catch (error) {
      setError(String(error))
    } finally {
      setBusy(false)
    }
  }
  let hostname = 'this site'
  try {
    hostname = new URL(destination).hostname
  } catch {
    /* Worker reports invalid destination. */
  }
  return (
    <main className="blocked-card">
      <p className="blocked-brand">Focus Flow</p>
      <h1>{status?.mode === 'allow' ? 'You can continue' : 'Blocked while in focus'}</h1>
      <p className="blocked-host">{hostname}</p>
      {status && (
        <>
          {status.mode === 'allow' && <p>This page is now allowed.</p>}
          {status.gated && status.list && (
            <p>
              Unlocks after {status.settings[status.list].sessions} focus sessions today (
              {status.progress.completed} done so far).
            </p>
          )}
          {(error || status.error) && (
            <p role="alert" className="blocked-error">
              {error ?? status.error}
            </p>
          )}
          {status.mode !== 'hard' && !status.gated && (
            <button disabled={busy || !!status.error} onClick={() => void proceed()}>
              {status.mode === 'allow'
                ? 'Continue'
                : `Continue for ${status.settings.bypassMinutes} minutes`}
            </button>
          )}
        </>
      )}
      {!status && <p role="status">{error ?? 'Checking your access rules…'}</p>}
      <a href="index.html">Return to Focus Flow</a>
    </main>
  )
}
