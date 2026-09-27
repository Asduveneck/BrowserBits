import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BlockedPage } from './BlockedPage'
import './blocked.css'
import { initTheme } from '../../initTheme'

initTheme()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BlockedPage />
  </StrictMode>,
)
