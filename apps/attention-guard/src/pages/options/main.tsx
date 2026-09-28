import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Button } from '@browserbits/ui'
import { send } from '../../lib/messaging'
import { originsFor, parseSettings, targetPattern } from '../../lib/model'
import type { Condition, Rule, Settings, Status } from '../../lib/model'
import '../../styles.css'

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
type Timing = 'always' | 'schedule' | 'deep-work'

function timing(rule: Rule): Timing {
  if (rule.conditions.some((condition) => condition.type === 'schedule')) return 'schedule'
  if (rule.conditions.some((condition) => condition.type === 'mode')) return 'deep-work'
  return 'always'
}

function conditionFor(value: Timing): Condition[] {
  if (value === 'schedule') {
    return [{ type: 'schedule', days: [1, 2, 3, 4, 5], start: '09:00', end: '17:00' }]
  }
  if (value === 'deep-work') return [{ type: 'mode', mode: 'deep-work' }]
  return []
}

function Options() {
  const [loaded, setLoaded] = useState<Status | null>(null)
  const [draft, setDraft] = useState<Settings | null>(null)
  const [domain, setDomain] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    void send({ type: 'GET_STATUS' })
      .then((response) => {
        setLoaded(response.status)
        setDraft(response.status.settings)
      })
      .catch((cause) => setError(String(cause)))
  }, [])

  function changeRule(id: string, change: (rule: Rule) => Rule) {
    setDraft((current) =>
      current
        ? { ...current, rules: current.rules.map((rule) => (rule.id === id ? change(rule) : rule)) }
        : current,
    )
    setSaved(false)
  }

  function addRule() {
    const value = domain.trim()
    if (!value || !draft) return
    setDraft({
      ...draft,
      rules: [
        ...draft.rules,
        {
          id: crypto.randomUUID(),
          target: { type: 'domain', domain: value },
          conditions: [],
          action: { type: 'block' },
          enabled: true,
        },
      ],
    })
    setDomain('')
    setSaved(false)
  }

  async function save() {
    if (!draft || !loaded) return
    setBusy(true)
    let newlyGranted: string[] = []
    try {
      const parsed = parseSettings(draft)
      const nextOrigins = originsFor(parsed)
      const previouslyGranted = (await chrome.permissions.getAll()).origins ?? []
      newlyGranted = nextOrigins.filter((origin) => !previouslyGranted.includes(origin))
      if (nextOrigins.length && !(await chrome.permissions.request({ origins: nextOrigins }))) {
        throw new Error('Site access is required to enforce these rules')
      }
      const response = await send({ type: 'SAVE_SETTINGS', settings: parsed })
      const previousOrigins = originsFor(loaded.settings)
      const unused = previousOrigins.filter((origin) => !nextOrigins.includes(origin))
      if (unused.length) await chrome.permissions.remove({ origins: unused })
      setLoaded(response.status)
      setDraft(response.status.settings)
      setError(null)
      setSaved(true)
    } catch (cause) {
      if (newlyGranted.length) await chrome.permissions.remove({ origins: newlyGranted })
      setError(cause instanceof Error ? cause.message : String(cause))
    } finally {
      setBusy(false)
    }
  }

  if (!draft) return <main className="options shell">Loading settings…</main>

  return (
    <main className="options shell">
      <header className="options-header">
        <div>
          <p className="eyebrow">ATTENTION GUARD</p>
          <h1>Rules that protect your attention</h1>
          <p>Add a site, then choose when it should be unavailable.</p>
        </div>
        <label className="switch-label large">
          <input
            type="checkbox"
            checked={draft.enabled}
            onChange={(event) => {
              setDraft({ ...draft, enabled: event.target.checked })
              setSaved(false)
            }}
          />
          Guard {draft.enabled ? 'on' : 'off'}
        </label>
      </header>

      <section className="add-card">
        <label htmlFor="new-domain">Add a distracting site</label>
        <div className="add-row">
          <input
            id="new-domain"
            value={domain}
            placeholder="reddit.com"
            onChange={(event) => setDomain(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') addRule()
            }}
          />
          <Button onClick={addRule}>Add site</Button>
        </div>
      </section>

      <section>
        <div className="section-heading">
          <h2>Site rules</h2>
          <span>{draft.rules.length}</span>
        </div>
        {draft.rules.length === 0 ? (
          <div className="empty-state wide">No rules yet. Add a domain above to get started.</div>
        ) : (
          <div className="rule-list">
            {draft.rules.map((rule) => {
              const schedule = rule.conditions.find(
                (condition): condition is Extract<Condition, { type: 'schedule' }> =>
                  condition.type === 'schedule',
              )
              return (
                <article className="rule-card" key={rule.id}>
                  <div className="rule-topline">
                    <label className="rule-enabled">
                      <input
                        type="checkbox"
                        checked={rule.enabled}
                        onChange={(event) =>
                          changeRule(rule.id, (current) => ({
                            ...current,
                            enabled: event.target.checked,
                          }))
                        }
                      />
                      <strong>{targetPattern(rule.target)}</strong>
                    </label>
                    <button
                      className="remove-button"
                      onClick={() => {
                        setDraft({
                          ...draft,
                          rules: draft.rules.filter((entry) => entry.id !== rule.id),
                        })
                        setSaved(false)
                      }}
                    >
                      Remove
                    </button>
                  </div>
                  <label className="field">
                    <span>Block</span>
                    <select
                      value={timing(rule)}
                      onChange={(event) =>
                        changeRule(rule.id, (current) => ({
                          ...current,
                          conditions: conditionFor(event.target.value as Timing),
                        }))
                      }
                    >
                      <option value="always">Always</option>
                      <option value="schedule">On a schedule</option>
                      <option value="deep-work">During Deep Work</option>
                    </select>
                  </label>
                  {schedule && (
                    <div className="schedule-editor">
                      <div className="days" aria-label="Scheduled days">
                        {DAYS.map((label, day) => (
                          <button
                            className={schedule.days.includes(day) ? 'selected' : ''}
                            key={label}
                            onClick={() =>
                              changeRule(rule.id, (current) => ({
                                ...current,
                                conditions: [
                                  {
                                    ...schedule,
                                    days: schedule.days.includes(day)
                                      ? schedule.days.filter((entry) => entry !== day)
                                      : [...schedule.days, day].sort(),
                                  },
                                ],
                              }))
                            }
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                      <div className="time-row">
                        <label>
                          From
                          <input
                            type="time"
                            value={schedule.start}
                            onChange={(event) =>
                              changeRule(rule.id, (current) => ({
                                ...current,
                                conditions: [{ ...schedule, start: event.target.value }],
                              }))
                            }
                          />
                        </label>
                        <label>
                          Until
                          <input
                            type="time"
                            value={schedule.end}
                            onChange={(event) =>
                              changeRule(rule.id, (current) => ({
                                ...current,
                                conditions: [{ ...schedule, end: event.target.value }],
                              }))
                            }
                          />
                        </label>
                      </div>
                    </div>
                  )}
                </article>
              )
            })}
          </div>
        )}
      </section>

      {(error || loaded?.error) && <p className="error">{error ?? loaded?.error}</p>}
      <div className="save-bar">
        <span>{saved ? 'Saved' : 'Changes are saved when you click Save rules.'}</span>
        <Button disabled={busy} onClick={() => void save()}>
          {busy ? 'Saving…' : 'Save rules'}
        </Button>
      </div>
    </main>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Options />
  </StrictMode>,
)
