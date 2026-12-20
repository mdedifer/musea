import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App.tsx'
import { preloadCover } from './preloadCover.ts'
import './styles/base.css'
import './styles/welcome.css'
import './styles/frame.css'
import './styles/dialogs.css'
import './styles/plan.css'
import './styles/museum.css'
import './styles/works.css'

preloadCover()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
