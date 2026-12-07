import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import 'leaflet/dist/leaflet.css'
import { SupabaseProvider } from './context/SupabaseContext'
import { LocationProvider } from './context/LocationContext'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <LocationProvider><SupabaseProvider><App /></SupabaseProvider></LocationProvider>
  </StrictMode>,
)

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => undefined)
  })
}
