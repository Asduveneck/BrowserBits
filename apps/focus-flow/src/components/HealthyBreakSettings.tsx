import { useState } from 'react'
import { DEFAULT_BREAK_SUGGESTIONS } from '../lib/healthyBreaks'
import type { useHealthyBreaks } from '../hooks/useHealthyBreaks'
import type { BreakNotificationLevel, BreakSuggestion } from '../types'
import SettingRow from './SettingRow'

interface Props {
  hook: ReturnType<typeof useHealthyBreaks>
}

export function HealthyBreakSettingsEditor({ hook }: Props) {
  const { settings, updateSettings } = hook
  const [suggestion, setSuggestion] = useState('')
  const saveSuggestions = (suggestions: BreakSuggestion[]) => updateSettings({ suggestions })

  const addSuggestion = () => {
    const label = suggestion.trim().slice(0, 50)
    if (!label || settings.suggestions.length >= 20) return
    if (settings.suggestions.some((item) => item.label.toLowerCase() === label.toLowerCase()))
      return
    void saveSuggestions([
      ...settings.suggestions,
      { id: crypto.randomUUID(), label, enabled: true, builtIn: false },
    ])
    setSuggestion('')
  }

  return (
    <div className="settings-stack">
      <SettingRow label="Enable healthy breaks" sub="show a screen-free break experience">
        <button
          type="button"
          className={`toggle-sw${settings.enabled ? ' on' : ''}`}
          aria-pressed={settings.enabled}
          onClick={() => updateSettings({ enabled: !settings.enabled })}
        />
      </SettingRow>
      <div className={!settings.enabled ? 'settings-disabled' : ''}>
        <SettingRow label="Open break tab" sub="open the minimal page when a break starts">
          <button
            type="button"
            className={`toggle-sw${settings.openBreakTab ? ' on' : ''}`}
            aria-pressed={settings.openBreakTab}
            disabled={!settings.enabled}
            onClick={() => updateSettings({ openBreakTab: !settings.openBreakTab })}
          />
        </SettingRow>
        <SettingRow label="Break-end alert" sub="how strongly Focus Flow gets your attention">
          <select
            className="sel"
            value={settings.notificationLevel}
            disabled={!settings.enabled}
            onChange={(event) =>
              updateSettings({ notificationLevel: event.target.value as BreakNotificationLevel })
            }
          >
            <option value="quiet">Quiet</option>
            <option value="normal">Normal</option>
            <option value="loud">Loud</option>
          </select>
        </SettingRow>
        <div className="setting-block">
          <div className="toggle-lbl">Break suggestions</div>
          <div className="toggle-sub">choose what appears on the break page</div>
          <div className="editable-list">
            {settings.suggestions.map((item) => (
              <div className="editable-list-row" key={item.id}>
                <label>
                  <input
                    type="checkbox"
                    checked={item.enabled}
                    disabled={!settings.enabled}
                    onChange={() =>
                      saveSuggestions(
                        settings.suggestions.map((candidate) =>
                          candidate.id === item.id
                            ? { ...candidate, enabled: !candidate.enabled }
                            : candidate,
                        ),
                      )
                    }
                  />
                  {item.label}
                </label>
                {!item.builtIn && (
                  <button
                    type="button"
                    className="text-action"
                    disabled={!settings.enabled}
                    onClick={() =>
                      saveSuggestions(
                        settings.suggestions.filter((candidate) => candidate.id !== item.id),
                      )
                    }
                    aria-label={`Remove ${item.label}`}
                  >
                    Remove
                  </button>
                )}
              </div>
            ))}
          </div>
          <div className="setting-input-row">
            <input
              className="setting-input"
              value={suggestion}
              maxLength={50}
              disabled={!settings.enabled}
              placeholder="Add a suggestion"
              onChange={(event) => setSuggestion(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') addSuggestion()
              }}
            />
            <button
              type="button"
              className="small-btn"
              disabled={!settings.enabled}
              onClick={addSuggestion}
            >
              Add
            </button>
          </div>
          <button
            type="button"
            className="text-action setting-reset"
            disabled={!settings.enabled}
            onClick={() => saveSuggestions(DEFAULT_BREAK_SUGGESTIONS)}
          >
            Restore defaults
          </button>
        </div>
      </div>
    </div>
  )
}
