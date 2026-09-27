import React from 'react'
import ReactDOM from 'react-dom/client'
import { BreakPage } from './BreakPage'
import './break.css'
import { initTheme } from '../../initTheme'

initTheme()

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <BreakPage />
  </React.StrictMode>,
)
