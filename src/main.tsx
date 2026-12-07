import { StrictMode, useContext, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import 'leaflet/dist/leaflet.css'
import { SupabaseProvider } from './context/SupabaseContext'
import { LocationProvider } from './context/LocationContext'
import { SupabaseContext } from './context/supabase-context'

function AccountScopedLocationProvider({ children }: { children: ReactNode }) {
  const cloud = useContext(SupabaseContext)
  return <LocationProvider key={cloud?.user?.id ?? 'guest'}>{children}</LocationProvider>
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <SupabaseProvider><AccountScopedLocationProvider><App /></AccountScopedLocationProvider></SupabaseProvider>
  </StrictMode>,
)

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => undefined)
  })
}
