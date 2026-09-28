import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Button } from '@browserbits/ui'
import { listenForStatus, send } from '../../lib/messaging'
import { targetPattern } from '../../lib/model'
import type { Status } from '../../lib/model'
import '../../styles.css'

function remaining(until: number, now: number): string {
  return `${Math.max(1, Math.ceil((until - now) / 60_000))}m left`
}

function Popup() {
  const [status, setStatus] = useState<Status | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    void send({ type: 'GET_STATUS' })
      .then((response) => setStatus(response.status))
      .catch((cause) => setError(String(cause)))
    return listenForStatus(setStatus)
  }, [])

  async function run(operation: () => Promise<{ status: Status }>) {
    setBusy(true)
    try {
      setStatus((await operation()).status)
      setError(null)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause))
    } finally {
      setBusy(false)
    }
  }

  if (!status) return <main className="popup shell">Loading Attention Guard…</main>
  const deepWorkActive = status.runtime.deepWorkEndsAt !== null

  return (
    <main className="popup shell">
      <header className="title-row">
        <div>
          <p className="eyebrow">ATTENTION GUARD</p>
          <h1>Stay on your path.</h1>
        </div>
        <label className="switch-label">
          <input
            type="checkbox"
            checked={status.settings.enabled}
            disabled={busy}
            onChange={(event) =>
              void run(() => send({ type: 'SET_ENABLED', enabled: event.target.checked }))
            }
          />
          {status.settings.enabled ? 'ON' : 'OFF'}
        </label>
      </header>

      <section className={`deep-work-card ${deepWorkActive ? 'active' : ''}`}>
        <div>
          <span className="section-label">Deep Work</span>
          <strong>
            {deepWorkActive ? remaining(status.runtime.deepWorkEndsAt!, status.now) : '60 minutes'}
          </strong>
        </div>
        <Button
          disabled={busy}
          onClick={() =>
            void run(() =>
              send(
                deepWorkActive
                  ? { type: 'STOP_DEEP_WORK' }
                  : { type: 'START_DEEP_WORK', durationMinutes: 60 },
              ),
            )
          }
        >
          {deepWorkActive ? 'End' : 'Start'}
        </Button>
      </section>

      <section>
        <div className="section-heading">
          <h2>Blocked sites</h2>
          <span>{status.settings.rules.length}</span>
        </div>
        {status.settings.rules.length === 0 ? (
          <div className="empty-state">Add a distracting site to create your first rule.</div>
        ) : (
          <div className="site-list">
            {status.settings.rules.map((rule) => {
              const ruleStatus = status.rules.find((entry) => entry.ruleId === rule.id)
              const allowedUntil = ruleStatus?.temporarilyAllowedUntil ?? null
              return (
                <article className="site-row" key={rule.id}>
                  <div className="site-summary">
                    <strong>{targetPattern(rule.target)}</strong>
                    <span className={ruleStatus?.active ? 'state blocked' : 'state'}>
                      {!rule.enabled
                        ? 'Disabled'
                        : allowedUntil
                          ? `Allowed · ${remaining(allowedUntil, status.now)}`
                          : ruleStatus?.active
                            ? 'Blocked'
                            : 'Waiting'}
                    </span>
                  </div>
                  {ruleStatus?.active && (
                    <div
                      className="access-buttons"
                      aria-label={`Temporarily allow ${targetPattern(rule.target)}`}
                    >
                      {[5, 10, 15].map((minutes) => (
                        <button
                          key={minutes}
                          disabled={busy}
                          onClick={() =>
                            void run(() =>
                              send({
                                type: 'TEMPORARILY_ALLOW',
                                ruleId: rule.id,
                                durationMinutes: minutes,
                              }),
                            )
                          }
                        >
                          {minutes}m
                        </button>
                      ))}
                    </div>
                  )}
                </article>
              )
            })}
          </div>
        )}
      </section>

      {(error || status.error) && <p className="error">{error ?? status.error}</p>}
      <footer className="popup-actions">
        <button onClick={() => void chrome.runtime.openOptionsPage()}>+ Add site</button>
        <button onClick={() => void chrome.runtime.openOptionsPage()}>Settings</button>
      </footer>
    </main>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Popup />
  </StrictMode>,
)
