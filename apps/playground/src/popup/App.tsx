import { useState, useEffect } from 'react'
import { Button } from '@browserbits/ui'
import { getStorage, setStorage } from '@browserbits/extension-utils'
import { showIndicator } from '../content/index'

const STORAGE_KEY = 'playground_value'

export function App() {
  const [value, setValue] = useState(0)
  const [status, setStatus] = useState('')

  useEffect(() => {
    getStorage<number>(STORAGE_KEY).then((stored) => {
      if (stored !== null) setValue(stored)
    })
  }, [])

  async function handleIncrement() {
    const next = value + 1
    setValue(next)
    await setStorage(STORAGE_KEY, next)
  }

  async function handleSend() {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
    if (tab?.id == null) {
      setStatus('No active tab found.')
    } else {
      try {
        // chrome.scripting.executeScript serializes showIndicator and runs it
        // in the page's isolated world. activeTab + scripting permissions cover
        // this without requiring host_permissions.
        await chrome.scripting.executeScript({
          target: { tabId: tab.id },
          func: showIndicator,
          args: [value],
        })
        setStatus('Sent!')
      } catch {
        setStatus('Cannot inject on this page.')
      }
    }
    setTimeout(() => setStatus(''), 2500)
  }

  return (
    <div style={{ padding: 16, minWidth: 240, fontFamily: 'sans-serif' }}>
      <h2 style={{ margin: '0 0 12px', fontSize: 16 }}>BrowserBits Playground</h2>
      <p style={{ margin: '0 0 12px', fontSize: 14 }}>
        Value: <strong>{value}</strong>
      </p>
      <div style={{ display: 'flex', gap: 8 }}>
        <Button onClick={handleIncrement}>Increment</Button>
        <Button onClick={handleSend} variant="secondary">
          Send to Page
        </Button>
      </div>
      {status && <p style={{ marginTop: 8, fontSize: 12, color: '#555' }}>{status}</p>}
    </div>
  )
}
