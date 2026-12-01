import { BackupSettings } from '../components/BackupSettings'
import { BlockingSettingsEditor } from '../components/BlockingSettings'
import { CollapsibleSection } from '@browserbits/ui'
import { useTimer } from '../hooks/useTimer'
import { useHealthyBreaks } from '../hooks/useHealthyBreaks'
import { useBlocking } from '../hooks/useBlocking'
import { useThemeSetting } from '../hooks/useThemeSetting'
import { NOTIFICATION_LABELS, COMPLETION_LABELS } from '../lib/timerDisplay'
import { THEME_LABELS, THEME_PREFERENCES, type ThemePreference } from '../lib/theme'
import SettingRow from '../components/SettingRow'
import { ParkingShortcutSetting } from '../components/ParkingShortcutSetting'
import { HealthyBreakSettingsEditor } from '../components/HealthyBreakSettings'
import type { NotificationSetting, CompletionBehavior, PinAdvanceBehavior } from '../types'

const SHORT_BREAK_DURATIONS = [5, 10, 15, 20]
const LONG_BREAK_DURATIONS = [10, 15, 20, 25, 30, 45]
const PIN_ADVANCE_LABELS: Record<PinAdvanceBehavior, string> = {
  ask: 'Ask me',
  'auto-advance': 'Auto-advance to next task',
}

interface Props {
  hook: ReturnType<typeof useTimer>
  advanceBehavior: PinAdvanceBehavior
  setAdvanceBehavior: (behavior: PinAdvanceBehavior) => void
  minimizeInFocus: boolean
  setMinimizeInFocus: (value: boolean) => void
}

export default function SettingsPanel({
  hook,
  advanceBehavior,
  setAdvanceBehavior,
  minimizeInFocus,
  setMinimizeInFocus,
}: Props) {
  const { state, setTimer } = hook
  const healthyBreaks = useHealthyBreaks()
  const blocking = useBlocking()
  const { theme, setTheme } = useThemeSetting()
  return (
    <div className="panel settings-panel">
      <CollapsibleSection title="Timer" defaultOpen>
        <div className="settings-stack">
          <SettingRow label="Long break" sub={`after ${state.longBreakAfter} sessions`}>
            <select
              className="sel"
              value={state.longBreakAfter}
              onChange={(event) => setTimer({ longBreakAfter: parseInt(event.target.value) })}
              disabled={!state.longBreakEnabled}
            >
              {[3, 4, 5, 6, 7].map((count) => (
                <option key={count} value={count}>
                  {count}
                </option>
              ))}
            </select>
            <button
              type="button"
              className={`toggle-sw${state.longBreakEnabled ? ' on' : ''}`}
              aria-pressed={state.longBreakEnabled}
              onClick={() => setTimer({ longBreakEnabled: !state.longBreakEnabled })}
            />
          </SettingRow>
          <SettingRow label="Short break duration" sub="length of a short break">
            <select
              className="sel"
              value={Math.round(state.shortBreakDuration / 60)}
              onChange={(event) =>
                setTimer({ shortBreakDuration: parseInt(event.target.value) * 60 })
              }
            >
              {SHORT_BREAK_DURATIONS.map((minutes) => (
                <option key={minutes} value={minutes}>
                  {minutes} min
                </option>
              ))}
            </select>
          </SettingRow>
          <SettingRow label="Long break duration" sub="length of a long break">
            <select
              className="sel"
              value={Math.round(state.longBreakDuration / 60)}
              onChange={(event) =>
                setTimer({ longBreakDuration: parseInt(event.target.value) * 60 })
              }
            >
              {LONG_BREAK_DURATIONS.map((minutes) => (
                <option key={minutes} value={minutes}>
                  {minutes} min
                </option>
              ))}
            </select>
          </SettingRow>
          <SettingRow label="Focus notification" sub="alert when a focus session ends">
            <select
              className="sel"
              value={state.notificationSetting}
              onChange={(event) =>
                setTimer({ notificationSetting: event.target.value as NotificationSetting })
              }
            >
              {(['off', 'quiet', 'sound'] as NotificationSetting[]).map((value) => (
                <option key={value} value={value}>
                  {NOTIFICATION_LABELS[value]}
                </option>
              ))}
            </select>
          </SettingRow>
          <SettingRow label="On focus end" sub="what happens when the timer reaches zero">
            <select
              className="sel"
              value={state.completionBehavior}
              onChange={(event) =>
                setTimer({ completionBehavior: event.target.value as CompletionBehavior })
              }
            >
              {(['stop', 'add-five', 'overtime'] as CompletionBehavior[]).map((value) => (
                <option key={value} value={value}>
                  {COMPLETION_LABELS[value]}
                </option>
              ))}
            </select>
          </SettingRow>
        </div>
      </CollapsibleSection>
      <CollapsibleSection title="Tasks and parking">
        <div className="settings-stack">
          <SettingRow label="After completing a pinned task" sub="choose the next task behavior">
            <select
              className="sel"
              value={advanceBehavior}
              onChange={(event) => setAdvanceBehavior(event.target.value as PinAdvanceBehavior)}
            >
              {(['ask', 'auto-advance'] as PinAdvanceBehavior[]).map((value) => (
                <option key={value} value={value}>
                  {PIN_ADVANCE_LABELS[value]}
                </option>
              ))}
            </select>
          </SettingRow>
          <ParkingShortcutSetting />
        </div>
      </CollapsibleSection>
      <CollapsibleSection
        title="Healthy breaks"
        summary={healthyBreaks.settings.enabled ? 'On' : 'Off'}
      >
        <HealthyBreakSettingsEditor hook={healthyBreaks} />
      </CollapsibleSection>
      <CollapsibleSection
        title="Website blocking"
        summary={blocking.status ? (blocking.status.settings.enabled ? 'On' : 'Off') : undefined}
      >
        <BlockingSettingsEditor hook={blocking} />
      </CollapsibleSection>
      <CollapsibleSection title="Appearance">
        <SettingRow label="Theme" sub="system follows your OS appearance">
          <select
            className="sel"
            value={theme}
            onChange={(event) => setTheme(event.target.value as ThemePreference)}
          >
            {THEME_PREFERENCES.map((value) => (
              <option key={value} value={value}>
                {THEME_LABELS[value]}
              </option>
            ))}
          </select>
        </SettingRow>
        <SettingRow
          label="Minimize timer settings while in Focus"
          sub="hide duration and task list while a focus session is running"
        >
          <button
            type="button"
            className={`toggle-sw${minimizeInFocus ? ' on' : ''}`}
            aria-pressed={minimizeInFocus}
            onClick={() => setMinimizeInFocus(!minimizeInFocus)}
          />
        </SettingRow>
      </CollapsibleSection>
      <CollapsibleSection title="Backup and restore">
        <BackupSettings />
      </CollapsibleSection>
    </div>
  )
}
