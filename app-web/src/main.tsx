import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import './index.css'
import App from './App.tsx'

// HashRouter (no BrowserRouter) a propósito: funciona idéntico en Cloudflare
// Pages, Vercel y GitHub Pages —incluso bajo subruta— sin reglas de rewrite
// ni 404 al recargar. Para una herramienta interna, esa robustez de
// despliegue vale el '#' en la URL. Si algún día se sirve en un dominio
// propio con control del servidor, se puede cambiar a BrowserRouter.
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <HashRouter>
      <App />
    </HashRouter>
  </StrictMode>,
)
