import { useRef, useState } from 'react'
import { parseBackup, type Backup } from '../lib/backup'
import { STORAGE_VERSION } from '../background/storage-version'

export function BackupSettings({ standalone = false }: { standalone?: boolean }) {
  const input = useRef<HTMLInputElement>(null)
  const [backup, setBackup] = useState<Backup | null>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  if (!standalone) {
    return (
      <div className="settings-stack">
        <p>
          Open backup and restore in its own window to keep the file selection and preview
          available.
        </p>
        <button
          type="button"
          className="small-btn"
          onClick={() => chrome.runtime.sendMessage({ type: 'OPEN_BACKUP_WINDOW' })}
        >
          Open backup and restore
        </button>
      </div>
    )
  }
  async function download() {
    setBusy(true)
    setMessage('')
    try {
      const response = await chrome.runtime.sendMessage({ type: 'EXPORT_BACKUP' })
      if (!response?.ok) throw new Error(response?.error ?? 'Backup failed')
      const url = URL.createObjectURL(
        new Blob([JSON.stringify(response.backup, null, 2)], { type: 'application/json' }),
      )
      const link = document.createElement('a')
      link.href = url
      link.download = `focus-flow-backup-${new Date().toISOString().slice(0, 10)}.json`
      link.click()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
      setMessage('Backup downloaded.')
    } catch (error) {
      setMessage(String(error))
    } finally {
      setBusy(false)
    }
  }
  async function select(file?: File) {
    setBackup(null)
    setMessage('')
    if (!file) return
    setBusy(true)
    try {
      setBackup(parseBackup(JSON.parse(await file.text()), STORAGE_VERSION))
    } catch (error) {
      setMessage(`Cannot restore: ${String(error)}`)
    } finally {
      setBusy(false)
    }
  }
  async function restore() {
    if (!backup) return
    setBusy(true)
    try {
      const response = await chrome.runtime.sendMessage({ type: 'RESTORE_BACKUP', backup })
      if (!response?.ok) throw new Error(response?.error ?? 'Restore failed')
      setBackup(null)
      setMessage('Backup restored. Timer paused.')
    } catch (error) {
      setMessage(String(error))
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="settings-stack">
      <p>
        Save tasks, parking items, activity, and all settings in a recoverable JSON file. Keep
        backups private: they contain your personal data.
      </p>
      <div className="backup-actions">
        <button type="button" className="small-btn" disabled={busy} onClick={() => void download()}>
          Download backup
        </button>
        <button
          type="button"
          className="small-btn"
          disabled={busy}
          onClick={() => input.current?.click()}
        >
          Choose backup…
        </button>
        <input
          ref={input}
          hidden
          type="file"
          accept=".json,application/json"
          onChange={(event) => {
            void select(event.target.files?.[0])
            event.target.value = ''
          }}
        />
      </div>
      {backup && (
        <div>
          <p>
            Backup from {new Date(backup.exportedAt).toLocaleString()}:{' '}
            {(backup.data.tasks as unknown[]).length} tasks,{' '}
            {(backup.data.parkingItems as unknown[]).length} parking items,{' '}
            {(backup.data.workSessions as unknown[]).length} work entries, and{' '}
            {(backup.data.delegationSessions as unknown[]).length} delegation entries.
          </p>
          <p>
            Restore replaces your current data and settings. Download a backup first to keep them.
            The timer will be paused. Website blocking may need site access granted again in its
            settings. Browser keyboard shortcuts are managed separately.
          </p>
          <div className="backup-actions">
            <button
              type="button"
              className="small-btn"
              disabled={busy}
              onClick={() => void restore()}
            >
              Replace data and restore
            </button>
            <button
              type="button"
              className="small-btn"
              disabled={busy}
              onClick={() => setBackup(null)}
            >
              Cancel
            </button>
          </div>
        </div>
      )}
      <p role="status" aria-live="polite">
        {message}
      </p>
    </div>
  )
}
