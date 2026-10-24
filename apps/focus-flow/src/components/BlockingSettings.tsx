import { useEffect, useState } from 'react'
import { BLOCKING_MODES, blockingOrigins, parseBlockingSettings } from '../lib/blocking'
import type { AccessRule, BlockingMode, BlockingSettings as Settings } from '../lib/blocking'
import { blockingSettingsForSave, type SaveScope } from '../lib/blockingSettingsDraft'
import { sendBlocking, useBlocking } from '../hooks/useBlocking'
import { EditableTextList } from './EditableTextList'

interface Props {
  hook: ReturnType<typeof useBlocking>
}

export function BlockingSettingsEditor({ hook }: Props) {
  const { status, setStatus, error: connectionError } = hook
  const [draft, setDraft] = useState<Settings | null>(null)
  const [busy, setBusy] = useState<SaveScope | null>(null)
  const [errors, setErrors] = useState<Partial<Record<SaveScope, string>>>({})
  const [saved, setSaved] = useState<Partial<Record<SaveScope, boolean>>>({})
  useEffect(() => {
    if (status && !draft) setDraft(structuredClone(status.settings))
  }, [status, draft])

  if (!draft || !status)
    return <p role="status">{connectionError ?? 'Loading website blocking…'}</p>
  const settings = draft
  const updateList = (mode: BlockingMode, changes: Partial<Settings[BlockingMode]>) => {
    setDraft({ ...settings, [mode]: { ...settings[mode], ...changes } })
    setSaved((previous) => ({ ...previous, [mode]: false }))
    setErrors((previous) => ({ ...previous, [mode]: undefined }))
  }
  const candidates = Object.fromEntries(
    BLOCKING_MODES.map((mode) => {
      try {
        return [mode, { settings: blockingSettingsForSave(status.settings, settings, mode) }]
      } catch (error) {
        return [mode, { error: error instanceof Error ? error.message : String(error) }]
      }
    }),
  ) as Record<BlockingMode, { settings?: Settings; error?: string }>
  const dirty = (mode: BlockingMode) =>
    JSON.stringify(settings[mode]) !== JSON.stringify(status.settings[mode])

  async function save(scope: SaveScope, next: Settings) {
    if (busy || !status) return
    setBusy(scope)
    setErrors((previous) => ({ ...previous, [scope]: undefined }))
    setSaved((previous) => ({ ...previous, [scope]: false }))
    try {
      const parsed = parseBlockingSettings(next)
      const origins = blockingOrigins(parsed)
      // Request directly in the click gesture; do not await a worker round trip first.
      // Bypass duration does not change the sites requiring access.
      if (
        scope !== 'bypassMinutes' &&
        origins.length &&
        !(await chrome.permissions.request({ origins }))
      )
        throw new Error('Site access was not granted. Your previous settings are unchanged.')
      const response = await sendBlocking({ type: 'SET_BLOCKING_SETTINGS', settings: parsed })
      setStatus(response.status)
      setDraft((previous) => previous && { ...previous, [scope]: response.status.settings[scope] })
      setSaved((previous) => ({ ...previous, [scope]: true }))
    } catch (error) {
      setErrors((previous) => ({
        ...previous,
        [scope]: error instanceof Error ? error.message : String(error),
      }))
    } finally {
      setBusy(null)
    }
  }
  const feedback = (scope: SaveScope) => (
    <>
      {errors[scope] && (
        <p role="alert" className="blocking-error">
          {errors[scope]}
        </p>
      )}
      {scope !== 'enabled' && saved[scope] && <p role="status">Changes saved.</p>}
    </>
  )
  return (
    <div className="blocking-settings settings-stack">
      <label className="blocking-check">
        <input
          type="checkbox"
          checked={status.settings.enabled}
          disabled={busy !== null}
          onChange={(event) =>
            void save('enabled', { ...status.settings, enabled: event.target.checked })
          }
        />
        Enable website blocking
      </label>
      {feedback('enabled')}
      {BLOCKING_MODES.map((mode) => (
        <fieldset key={mode} className="blocking-list" disabled={busy !== null}>
          <legend>{mode === 'soft' ? 'Soft list' : 'Hard list'}</legend>
          <p className="blocking-help">
            {mode === 'soft'
              ? 'Pause and confirm to temporarily access blocked sites.'
              : 'Block access until an allowance or exception applies.'}
          </p>
          <label>
            <span className="blocking-label">
              Sites — one hostname or hostname/path each
              <span
                className="blocking-info"
                tabIndex={0}
                role="img"
                aria-label="Press Enter to add or finish editing, then Save changes to apply."
                data-tooltip="Press Enter to add or finish editing, then Save changes to apply."
              >
                ⓘ
              </span>
            </span>
            <EditableTextList
              items={settings[mode].patterns}
              itemLabel="site"
              addLabel="New site"
              addPlaceholder="example.com… Enter to add"
              onAdd={(text) => updateList(mode, { patterns: [...settings[mode].patterns, text] })}
              onEdit={(index, text) =>
                updateList(mode, {
                  patterns: settings[mode].patterns.map((item, i) => (i === index ? text : item)),
                })
              }
              onDelete={(index) =>
                updateList(mode, {
                  patterns: settings[mode].patterns.filter((_, i) => i !== index),
                })
              }
            />
          </label>
          <label>
            <span className="blocking-label">
              Exceptions — one hostname or hostname/path each
              <span
                className="blocking-info"
                tabIndex={0}
                role="img"
                aria-label="Press Enter to add or finish editing, then Save changes to apply. Include the hostname. A path exception allows that page and its descendants, but not sibling paths. A trailing slash is added automatically. Exceptions apply only to this list, including its session requirement; the other list can still restrict access."
                data-tooltip="Press Enter to add or finish editing, then Save changes to apply. Include the hostname. A path exception allows that page and its descendants, but not sibling paths. A trailing slash is added automatically. Exceptions apply only to this list, including its session requirement; the other list can still restrict access."
              >
                ⓘ
              </span>
            </span>
            <EditableTextList
              items={settings[mode].exceptions}
              itemLabel="exception"
              addLabel="New exception"
              addPlaceholder="reddit.com/r/programming/… Enter to add"
              onAdd={(text) =>
                updateList(mode, { exceptions: [...settings[mode].exceptions, text] })
              }
              onEdit={(index, text) =>
                updateList(mode, {
                  exceptions: settings[mode].exceptions.map((item, i) =>
                    i === index ? text : item,
                  ),
                })
              }
              onDelete={(index) =>
                updateList(mode, {
                  exceptions: settings[mode].exceptions.filter((_, i) => i !== index),
                })
              }
            />
          </label>
          <label>
            Automatically allow access
            <select
              className="sel"
              value={settings[mode].access}
              onChange={(event) => updateList(mode, { access: event.target.value as AccessRule })}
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
                onChange={(event) => updateList(mode, { unlockTime: event.target.value })}
              />
            </label>
          )}
          <label className="blocking-check">
            <input
              type="checkbox"
              checked={settings[mode].requireSessions}
              onChange={(event) => updateList(mode, { requireSessions: event.target.checked })}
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
                onChange={(event) => updateList(mode, { sessions: Number(event.target.value) })}
              />
            </label>
          )}
          {settings[mode].requireSessions && (
            <p className="blocking-help">
              Until enough sessions are completed, only exceptions allow access. Soft confirmation
              and break/time allowances are disabled.
            </p>
          )}
          {dirty(mode) && (
            <>
              <p role="status">Unsaved changes — save to apply this list.</p>
              {candidates[mode].error && (
                <p role="alert" className="blocking-error">
                  {candidates[mode].error}
                </p>
              )}
              <button
                type="button"
                className="small-btn blocking-save"
                disabled={busy !== null || !candidates[mode].settings}
                onClick={() => {
                  const next = candidates[mode].settings
                  if (next) void save(mode, next)
                }}
              >
                {busy === mode ? 'Saving…' : 'Save changes'}
              </button>
            </>
          )}
          {feedback(mode)}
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
          disabled={busy !== null}
          onChange={(event) => {
            setDraft({ ...settings, bypassMinutes: Number(event.target.value) })
            setSaved((previous) => ({ ...previous, bypassMinutes: false }))
            setErrors((previous) => ({ ...previous, bypassMinutes: undefined }))
          }}
          onBlur={() => {
            if (settings.bypassMinutes !== status.settings.bypassMinutes)
              void save('bypassMinutes', {
                ...status.settings,
                bypassMinutes: settings.bypassMinutes,
              })
          }}
        />
      </label>
      <p className="blocking-help">Saves automatically when you leave the duration field.</p>
      {feedback('bypassMinutes')}
      <details className="blocking-help">
        <summary>How blocking rules interact</summary>
        <p>
          Sites include subdomains. More-specific patterns win; hard wins ties. Unmet session
          requirements override both lists. Paused or queued breaks do not allow access. Clock
          allowances apply during focus too.
        </p>
      </details>
      {(connectionError || status.error) && (
        <p role="alert" className="blocking-error">
          {connectionError ?? status.error}
        </p>
      )}
    </div>
  )
}
