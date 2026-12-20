import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App, catalog } from './App.tsx'
import { primeMuseums } from './catalog/CatalogContext.tsx'
import { preloadCover } from './preloadCover.ts'
import './styles/base.css'
import './styles/welcome.css'
import './styles/frame.css'
import './styles/dialogs.css'
import './styles/plan.css'
import './styles/museum.css'
import './styles/works.css'

preloadCover()

// Not for long: a slow index must not keep the page empty.
const waitLimit = new Promise((resolve) => setTimeout(resolve, 800))
void Promise.race([primeMuseums(catalog), waitLimit]).then(() =>
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  ),
)
