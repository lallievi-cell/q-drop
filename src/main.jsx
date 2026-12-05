import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './App.css'
import './styles/arena.css'
import './styles/pieces.css'
import './styles/menu.css'
import './styles/panels.css'
import './styles/shop.css'
import './styles/encounters.css'
import './styles/board-effects.css'
import './styles/controls.css'
import './styles/sectors.css'
import App from './App.jsx'
import { registerSW } from 'virtual:pwa-register'

// Register PWA service worker
registerSW({ immediate: true })

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
