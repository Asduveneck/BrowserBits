// src/Panel/SettingsPanel.tsx
import { useTimer } from '../hooks/useTimer'
import { NOTIFICATION_LABELS, COMPLETION_LABELS } from '../lib/timerDisplay'
import SettingRow from '../components/SettingRow'
import { ParkingShortcutSetting } from '../components/ParkingShortcutSetting'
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

  return (
    <div className="panel">
      <ParkingShortcutSetting />
      <SettingRow label="Long break" sub={`after ${state.longBreakAfter} sessions`}>
        <select
          className="sel"
          value={state.longBreakAfter}
          onChange={(e) => setTimer({ longBreakAfter: parseInt(e.target.value) })}
          disabled={!state.longBreakEnabled}
        >
          {[3, 4, 5, 6, 7].map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
        <div
          className={`toggle-sw${state.longBreakEnabled ? ' on' : ''}`}
          onClick={() => setTimer({ longBreakEnabled: !state.longBreakEnabled })}
        />
      </SettingRow>

      <SettingRow label="Short break duration" sub="length of a short break">
        <select
          className="sel"
          value={Math.round(state.shortBreakDuration / 60)}
          onChange={(e) => setTimer({ shortBreakDuration: parseInt(e.target.value) * 60 })}
        >
          {SHORT_BREAK_DURATIONS.map((min) => (
            <option key={min} value={min}>
              {min} min
            </option>
          ))}
        </select>
      </SettingRow>

      <SettingRow label="Long break duration" sub="length of a long break">
        <select
          className="sel"
          value={Math.round(state.longBreakDuration / 60)}
          onChange={(e) => setTimer({ longBreakDuration: parseInt(e.target.value) * 60 })}
        >
          {LONG_BREAK_DURATIONS.map((min) => (
            <option key={min} value={min}>
              {min} min
            </option>
          ))}
        </select>
      </SettingRow>

      <SettingRow label="Notification" sub="alert when session ends">
        <select
          className="sel"
          value={state.notificationSetting}
          onChange={(e) => setTimer({ notificationSetting: e.target.value as NotificationSetting })}
        >
          {(['off', 'quiet', 'sound'] as NotificationSetting[]).map((v) => (
            <option key={v} value={v}>
              {NOTIFICATION_LABELS[v]}
            </option>
          ))}
        </select>
      </SettingRow>

      <SettingRow
        label="On focus end"
        sub={
          state.completionBehavior === 'stop'
            ? 'stop and wait'
            : state.completionBehavior === 'add-five'
              ? 'add 5 more minutes'
              : 'keep running past zero'
        }
      >
        <select
          className="sel"
          value={state.completionBehavior}
          onChange={(e) => setTimer({ completionBehavior: e.target.value as CompletionBehavior })}
        >
          {(['stop', 'add-five', 'overtime'] as CompletionBehavior[]).map((v) => (
            <option key={v} value={v}>
              {COMPLETION_LABELS[v]}
            </option>
          ))}
        </select>
      </SettingRow>

      <SettingRow
        label="After completing a pinned task"
        sub={
          advanceBehavior === 'auto-advance'
            ? 'automatically pin the next task'
            : 'unpin and show the task list'
        }
      >
        <select
          className="sel"
          value={advanceBehavior}
          onChange={(e) => setAdvanceBehavior(e.target.value as PinAdvanceBehavior)}
        >
          {(['ask', 'auto-advance'] as PinAdvanceBehavior[]).map((v) => (
            <option key={v} value={v}>
              {PIN_ADVANCE_LABELS[v]}
            </option>
          ))}
        </select>
      </SettingRow>

      <SettingRow
        label="Minimize timer settings while in Focus"
        sub="hide duration and task list while a focus session is running"
      >
        <div
          className={`toggle-sw${minimizeInFocus ? ' on' : ''}`}
          onClick={() => setMinimizeInFocus(!minimizeInFocus)}
        />
      </SettingRow>
    </div>
  )
}
