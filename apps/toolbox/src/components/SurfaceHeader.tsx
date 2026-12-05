import { Icon } from './Icon'

// Brand header with the settings toggle, shared by the popup and side panel.
export function SurfaceHeader({
  settings,
  onToggleSettings,
}: {
  settings: boolean
  onToggleSettings: () => void
}) {
  return (
    <header className="header">
      <div className="brand">
        <Icon name="grid" />
        <h1>
          BrowserBits <span>Toolbox</span>
        </h1>
      </div>
      <button
        className="icon-button"
        aria-label={settings ? 'Back to utilities' : 'Settings'}
        aria-pressed={settings}
        onClick={onToggleSettings}
      >
        <Icon name="settings" />
      </button>
    </header>
  )
}
