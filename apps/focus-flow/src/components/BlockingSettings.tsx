import { useEffect, useState } from 'react'
import { BLOCKING_MODES, blockingOrigins, parseBlockingSettings } from '../lib/blocking'
import type { AccessRule, BlockingMode, BlockingSettings as Settings } from '../lib/blocking'
import { sendBlocking, useBlocking } from '../hooks/useBlocking'
import { EditableTextList } from './EditableTextList'

export function BlockingSettingsEditor() {
  const { status, setStatus, error: connectionError } = useBlocking()
  const [draft, setDraft] = useState<Settings | null>(null)
  const [sites, setSites] = useState<Record<BlockingMode, string[]>>({ soft: [], hard: [] })
  const [exceptions, setExceptions] = useState<Record<BlockingMode, string[]>>({
    soft: [],
    hard: [],
  })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  useEffect(() => {
    if (status && !draft) {
      setDraft(structuredClone(status.settings))
      setSites({
        soft: status.settings.soft.patterns,
        hard: status.settings.hard.patterns,
      })
      setExceptions({
        soft: status.settings.soft.exceptions,
        hard: status.settings.hard.exceptions,
      })
    }
  }, [status, draft])

  if (!draft || !status)
    return <p role="status">{connectionError ?? 'Loading website blocking…'}</p>
  const settings = draft
  const update = (next: Settings) => {
    setDraft(next)
    setSaved(false)
  }
  let parsed: Settings | null = null
  let validationError: string | null = null
  try {
    parsed = parseBlockingSettings({
      ...settings,
      ...Object.fromEntries(
        BLOCKING_MODES.map((mode) => [
          mode,
          {
            ...settings[mode],
            exceptions: exceptions[mode],
            patterns: sites[mode],
          },
        ]),
      ),
    })
  } catch (error) {
    validationError = error instanceof Error ? error.message : String(error)
  }

  async function save() {
    if (!parsed) return
    setBusy(true)
    setError(null)
    setSaved(false)
    try {
      const origins = blockingOrigins(parsed)
      // Request directly in the click gesture; do not await a worker round trip first.
      if (origins.length && !(await chrome.permissions.request({ origins })))
        throw new Error('Site access was not granted. Your previous settings are unchanged.')
      const response = await sendBlocking({ type: 'SET_BLOCKING_SETTINGS', settings: parsed })
      setStatus(response.status)
      setDraft(structuredClone(response.status.settings))
      setSites({
        soft: response.status.settings.soft.patterns,
        hard: response.status.settings.hard.patterns,
      })
      setExceptions({
        soft: response.status.settings.soft.exceptions,
        hard: response.status.settings.hard.exceptions,
      })
      setSaved(true)
    } catch (error) {
      setError(error instanceof Error ? error.message : String(error))
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="blocking-settings settings-stack">
      <label className="blocking-check">
        <input
          type="checkbox"
          checked={settings.enabled}
          onChange={(event) => update({ ...settings, enabled: event.target.checked })}
        />
        Enable website blocking
      </label>
      {BLOCKING_MODES.map((mode) => (
        <fieldset key={mode} className="blocking-list">
          <legend>{mode === 'soft' ? 'Soft list' : 'Hard list'}</legend>
          <p className="blocking-help">
            {mode === 'soft'
              ? 'Soft blocking adds a pause for confirmation. When a site is restricted, you can confirm to continue in this tab for your chosen bypass duration.'
              : 'Hard blocking stops access while a site is restricted. There is no confirmation button or temporary bypass; access opens only through your configured allowances or exceptions.'}
          </p>
          <label>
            Sites — one hostname or hostname/path each
            <EditableTextList
              items={sites[mode]}
              itemLabel="site"
              addLabel="New site"
              addPlaceholder="example.com… Enter to add"
              onAdd={(text) => {
                setSites({ ...sites, [mode]: [...sites[mode], text] })
                setSaved(false)
              }}
              onEdit={(index, text) => {
                setSites({
                  ...sites,
                  [mode]: sites[mode].map((item, i) => (i === index ? text : item)),
                })
                setSaved(false)
              }}
              onDelete={(index) => {
                setSites({ ...sites, [mode]: sites[mode].filter((_, i) => i !== index) })
                setSaved(false)
              }}
            />
          </label>
          <label>
            Exceptions — one hostname or hostname/path each
            <EditableTextList
              items={exceptions[mode]}
              itemLabel="exception"
              addLabel="New exception"
              addPlaceholder="reddit.com/r/programming/… Enter to add"
              onAdd={(text) => {
                setExceptions({ ...exceptions, [mode]: [...exceptions[mode], text] })
                setSaved(false)
              }}
              onEdit={(index, text) => {
                setExceptions({
                  ...exceptions,
                  [mode]: exceptions[mode].map((item, i) => (i === index ? text : item)),
                })
                setSaved(false)
              }}
              onDelete={(index) => {
                setExceptions({
                  ...exceptions,
                  [mode]: exceptions[mode].filter((_, i) => i !== index),
                })
                setSaved(false)
              }}
            />
          </label>
          <p className="blocking-help">
            Include the hostname. reddit.com/r/programming/ allows that page and its posts, but not
            reddit.com/r/programminghumor. A trailing slash is added to path exceptions
            automatically. Exceptions apply only to this list, including its session requirement;
            the other list can still restrict the site.
          </p>
          <label>
            Automatically allow access
            <select
              className="sel"
              value={settings[mode].access}
              onChange={(event) =>
                update({
                  ...settings,
                  [mode]: { ...settings[mode], access: event.target.value as AccessRule },
                })
              }
            >
              <option value="never">No automatic access</option>
              <option value="breaks">During running breaks</option>
              <option value="time">After a daily time</option>
              <option value="breaks-or-time">Breaks or after a daily time</option>
            </select>
          </label>
          {['time', 'breaks-or-time'].includes(settings[mode].access) && (
            <label>
              Unlock daily until midnight (local time)
              <input
                className="setting-input"
                type="time"
                value={settings[mode].unlockTime}
                onChange={(event) =>
                  update({
                    ...settings,
                    [mode]: { ...settings[mode], unlockTime: event.target.value },
                  })
                }
              />
            </label>
          )}
          <label className="blocking-check">
            <input
              type="checkbox"
              checked={settings[mode].requireSessions}
              onChange={(event) =>
                update({
                  ...settings,
                  [mode]: { ...settings[mode], requireSessions: event.target.checked },
                })
              }
            />
            Require completed focus sessions first
          </label>
          {settings[mode].requireSessions && (
            <label>
              Sessions required today
              <input
                className="setting-input"
                type="number"
                min={1}
                step={1}
                value={settings[mode].sessions || ''}
                onChange={(event) =>
                  update({
                    ...settings,
                    [mode]: { ...settings[mode], sessions: Number(event.target.value) },
                  })
                }
              />
            </label>
          )}
          <p className="blocking-help">
            A session requirement prevents access to non-exempt sites until met. This also disables
            soft-block confirmation and break/time allowances until enough sessions are completed.
          </p>
        </fieldset>
      ))}
      <label>
        Soft bypass duration (minutes)
        <input
          className="setting-input"
          type="number"
          min={1}
          max={60}
          step={1}
          value={settings.bypassMinutes || ''}
          onChange={(event) => update({ ...settings, bypassMinutes: Number(event.target.value) })}
        />
      </label>
      <p className="blocking-help">
        Sites include subdomains. More-specific patterns win; hard wins ties. Unmet session
        requirements override both lists. Paused or queued breaks do not allow access. Clock
        allowances apply during focus too.
      </p>
      {(validationError || error || connectionError || status.error) && (
        <p role="alert" className="blocking-error">
          {validationError ?? error ?? connectionError ?? status.error}
        </p>
      )}
      <button
        type="button"
        className="small-btn"
        disabled={busy || !parsed}
        onClick={() => void save()}
      >
        {busy ? 'Saving…' : 'Save blocking settings'}
      </button>
      {saved && (
        <p role="status">Settings saved.{status.error ? ' Enforcement needs attention.' : ''}</p>
      )}
    </div>
  )
}
