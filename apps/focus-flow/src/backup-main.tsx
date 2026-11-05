import React from 'react'
import ReactDOM from 'react-dom/client'
import { BackupSettings } from './components/BackupSettings'
import { initTheme } from './initTheme'
import './App.css'

initTheme()

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <main className="app">
      <header className="app-header">
        <div className="logo">Backup and restore</div>
      </header>
      <section className="app-body panel settings-panel">
        <BackupSettings standalone />
      </section>
    </main>
  </React.StrictMode>,
)
