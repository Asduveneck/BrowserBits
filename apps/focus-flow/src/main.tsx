// src/main.tsx
import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import { ParkingCapturePanel } from './Panel/ParkingCapturePanel'
import { initTheme } from './initTheme'

initTheme()

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    {new URLSearchParams(window.location.search).get('capture') === 'parking' ? (
      <ParkingCapturePanel />
    ) : (
      <App />
    )}
  </React.StrictMode>,
)
