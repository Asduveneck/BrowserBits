import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Button } from '@browserbits/ui'
import { send } from '../../lib/messaging'
import type { Status } from '../../lib/model'
import '../../styles.css'

function Blocked() {
  const destination = location.hash.slice(1)
  const [status, setStatus] = useState<Status | null>(null)
  const [ruleId, setRuleId] = useState<string | undefined>()
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  let hostname = 'this site'
  try {
    hostname = new URL(destination).hostname
  } catch {
    // The worker will reject invalid destinations; keep the page readable.
  }

  useEffect(() => {
    void send({ type: 'INSPECT_BLOCKED_URL', url: destination })
      .then((response) => {
        setStatus(response.status)
        setRuleId(response.blockedRuleId)
      })
      .catch((cause) => setError(String(cause)))
  }, [destination])

  async function continueFor(durationMinutes: number) {
    setBusy(true)
    try {
      await send({ type: 'CONTINUE_BLOCKED_URL', url: destination, durationMinutes })
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause))
      setBusy(false)
    }
  }

  const deepWork = status?.runtime.deepWorkEndsAt !== null
  return (
    <main className="blocked shell">
      <div className="guard-mark" aria-hidden="true">
        AG
      </div>
      <p className="eyebrow">ATTENTION GUARD</p>
      <h1>{hostname} is blocked</h1>
      <p className="blocked-copy">
        {deepWork
          ? 'Deep Work is active. Keep the promise you made to your attention.'
          : 'A rule you created is active right now.'}
      </p>
      {ruleId ? (
        <div className="blocked-actions">
          <span>Temporarily allow</span>
          <div>
            {[5, 10, 15].map((minutes) => (
              <Button key={minutes} disabled={busy} onClick={() => void continueFor(minutes)}>
                {minutes} min
              </Button>
            ))}
          </div>
        </div>
      ) : status ? (
        <Button disabled={busy} onClick={() => void continueFor(5)}>
          Continue
        </Button>
      ) : null}
      {error && <p className="error">{error}</p>}
      <button className="text-button" onClick={() => void chrome.runtime.openOptionsPage()}>
        Open settings
      </button>
    </main>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Blocked />
  </StrictMode>,
)
