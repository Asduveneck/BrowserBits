import type { Theme } from './useTheme'

// The Day / Night / System choice behind the gear on both surfaces. The surface
// calls useTheme itself so live synchronization runs while settings are closed.
export function AppearanceSettings({
  theme,
  changeTheme,
  themeError,
  onDone,
}: {
  theme: Theme
  changeTheme: (next: Theme) => Promise<void>
  themeError: string
  onDone: () => void
}) {
  return (
    <section aria-labelledby="settings-title">
      <div className="section-heading">
        <h2 id="settings-title">Settings</h2>
        <span className="badge">Appearance</span>
      </div>
      <p className="description">Make Toolbox feel at home.</p>
      <fieldset>
        <legend>Appearance</legend>
        <div className="theme-options">
          {(
            [
              ['light', '☀', 'Day'],
              ['dark', '☾', 'Night'],
              ['system', '◐', 'System'],
            ] as const
          ).map(([value, icon, label]) => (
            <label key={value} className={theme === value ? 'theme-option active' : 'theme-option'}>
              <input
                type="radio"
                name="theme"
                value={value}
                checked={theme === value}
                onChange={() => void changeTheme(value)}
              />
              <span aria-hidden="true">{icon}</span>
              {label}
            </label>
          ))}
        </div>
      </fieldset>
      <p className="hint">
        System follows your device’s appearance. Your choice is saved across Toolbox windows.
      </p>
      {themeError && <p role="alert">{themeError}</p>}
      <button className="primary" onClick={onDone}>
        Back to utilities
      </button>
    </section>
  )
}
