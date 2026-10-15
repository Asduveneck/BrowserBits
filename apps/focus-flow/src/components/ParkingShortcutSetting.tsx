import { useEffect, useState } from 'react'
import SettingRow from './SettingRow'

export function ParkingShortcutSetting() {
  const [enabled, setEnabled] = useState(false)
  const [shortcut, setShortcut] = useState('Not assigned')
  const [error, setError] = useState('')
  useEffect(() => {
    const load = () => {
      void chrome.storage.local.get('parkingShortcutEnabled').then((saved) => {
        setEnabled(saved.parkingShortcutEnabled === true)
      })
      void chrome.commands.getAll().then((commands) => {
        setShortcut(
          commands.find((command) => command.name === 'capture-parking')?.shortcut ||
            'Not assigned',
        )
      })
    }
    load()
    chrome.storage.onChanged.addListener(load)
    window.addEventListener('focus', load)
    return () => {
      chrome.storage.onChanged.removeListener(load)
      window.removeEventListener('focus', load)
    }
  }, [])
  return (
    <>
      <SettingRow
        label="Parking capture shortcut"
        sub={`Capture without opening the full popup · ${shortcut}`}
      >
        <button
          type="button"
          role="switch"
          aria-checked={enabled}
          aria-label="Enable parking capture shortcut"
          className={`toggle-sw${enabled ? ' on' : ''}`}
          onClick={async () => {
            try {
              await chrome.storage.local.set({ parkingShortcutEnabled: !enabled })
              setError('')
            } catch {
              setError('Could not save shortcut setting. Please try again.')
            }
          }}
        />
      </SettingRow>
      <button
        className="import-btn"
        onClick={() =>
          // Firefox cannot open about:addons from tabs.create; it has its own API.
          void (chrome.commands.openShortcutSettings
            ? chrome.commands.openShortcutSettings()
            : chrome.tabs.create({ url: 'chrome://extensions/shortcuts' }))
        }
      >
        Configure keyboard shortcut
      </button>
      {error && <p role="alert">{error}</p>}
    </>
  )
}
