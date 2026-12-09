import { lazy, Suspense, useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react'
import { BrowserRouter, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import {
  AlertTriangle, Bell, BookOpen, Check, ChevronRight, Cloud, CloudDrizzle, CloudFog, CloudLightning, CloudSnow, CloudRain, CloudSun, Compass,
  HeartPulse, Home, Info, LocateFixed, Map, Menu, MessageCircle, Moon, Settings, Shield,
  Sun, ThermometerSnowflake, X, ClipboardList, RefreshCw,
} from 'lucide-react'
import type { City, Theme, Unit, WeatherData } from './types'
import { searchCities, weatherCodeDescription } from './services/weather.service'
import { assessWinterRisk } from './utils/risk-engine'
import { clearCurrentStorageScope, KEYS, loadJson, saveJson } from './utils/storage'
import { answerWeatherQuestion, askAssistant, askLocalAssistant, getAssistantStatus, initializeLocalAssistant, isLocalAssistantReady, LOCAL_MODEL_ID, offlineAnswer, predefinedSafetyAnswer, type ChatMessage } from './services/assistant.service'
import { fetchOfficialUzbekistanAlerts, generateWeatherAdvisories, type OfficialWeatherAlert, type WeatherAdvisory } from './services/weather-alerts.service'
import { useSupabaseSync } from './hooks/useSupabaseSync'
import { useLocationContext } from './hooks/useLocation'
import './App.css'

const SafetyMap = lazy(() => import('./pages/SafetyMap'))
const WeatherCharts = lazy(() => import('./components/charts/WeatherCharts'))

type Prefs = { theme: Theme; unit: Unit; reduced: boolean; city: City }
type AppNotification = { id: string; title: string; message: string; category: string; isRead: boolean; createdAt: string }
const defaultPrefs: Prefs = { theme: 'light', unit: 'celsius', reduced: false, city: { name: 'Location not selected', latitude: 0, longitude: 0 } }


function usePrefs() {
  const [prefs, setPrefs] = useState<Prefs>(() => ({ ...defaultPrefs, ...loadJson(KEYS.prefs, {}) }))
  useEffect(() => saveJson(KEYS.prefs, prefs), [prefs])
  useEffect(() => {
    const systemDark = window.matchMedia('(prefers-color-scheme: dark)').matches
    const theme = prefs.theme === 'system' ? (systemDark ? 'dark' : 'light') : prefs.theme
    document.documentElement.dataset.theme = theme
  }, [prefs.theme])
  useEffect(() => {
    if (prefs.theme !== 'system') return
    const preference = window.matchMedia('(prefers-color-scheme: dark)')
    const update = () => { document.documentElement.dataset.theme = preference.matches ? 'dark' : 'light' }
    preference.addEventListener('change', update)
    return () => preference.removeEventListener('change', update)
  }, [prefs.theme])
  return [prefs, setPrefs] as const
}

function Logo({ compact = false }: { compact?: boolean }) {
  return <div className="brand"><img src="/logo.svg" alt="" /><span>FrostGuard <b>AI</b></span>{compact && null}</div>
}

function AppShell() {
  const [prefs, setPrefs] = usePrefs()
  const { user: cloudUser, cloudSyncEnabled, cloudDataReady, syncNow } = useSupabaseSync()
  const locationContext = useLocationContext()
  const { activeCity, weather, weatherStatus, lastWeatherCheckedAt, nextWeatherRefreshAt, selectCity: selectGlobalCity, useMyLocation: requestLocation, refreshWeather } = locationContext
  const [mobileMenu, setMobileMenu] = useState(false)
  const [cityQuery, setCityQuery] = useState('')
  const [cityResults, setCityResults] = useState<City[]>([])
  const [citySearchIndex, setCitySearchIndex] = useState(-1)
  const [showOnboarding, setShowOnboarding] = useState(() => loadJson<boolean>(KEYS.onboarding, false) !== true)
  const [showLocationPrompt, setShowLocationPrompt] = useState(() => loadJson<boolean>(KEYS.locationPrompt, false) !== true)
  const [onboardingStep, setOnboardingStep] = useState(0)
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [notifications, setNotifications] = useState<AppNotification[]>(() => loadJson<AppNotification[]>(KEYS.notifications, []))
  const [officialAlerts, setOfficialAlerts] = useState<OfficialWeatherAlert[]>([])
  const [officialAlertStatus, setOfficialAlertStatus] = useState<'live' | 'unavailable'>('live')
  const [advisories, setAdvisories] = useState<WeatherAdvisory[]>([])
  const hasSavedNotifications = useRef(loadJson<AppNotification[] | null>(KEYS.notifications, null) !== null)
  const navigate = useNavigate()
  const location = useLocation()
  const loadingWeather = weatherStatus === 'updating'

  useEffect(() => {
    if (!cloudUser || !cloudSyncEnabled || !cloudDataReady) return
    void syncNow()
  }, [prefs.theme, prefs.unit, prefs.reduced, prefs.city.name, prefs.city.latitude, prefs.city.longitude, cloudUser, cloudSyncEnabled, cloudDataReady, syncNow])

  useEffect(() => {
    if (!activeCity) {
      setOfficialAlerts([])
      setOfficialAlertStatus('live')
      setAdvisories([])
      return
    }
    const controller = new AbortController()
    setAdvisories(generateWeatherAdvisories(weather))
    void fetchOfficialUzbekistanAlerts(activeCity, controller.signal).then(result => {
      if (controller.signal.aborted) return
      setOfficialAlerts(result.alerts)
      setOfficialAlertStatus(result.status)
    })
    return () => controller.abort()
  }, [activeCity?.latitude, activeCity?.longitude, activeCity?.admin1, activeCity?.country, weather?.dataTimestamp, weather?.fetchedAt])

  useEffect(() => {
    saveJson(KEYS.notifications, notifications)
    if (cloudUser && cloudSyncEnabled && cloudDataReady) void syncNow()
  }, [notifications, cloudUser, cloudSyncEnabled, cloudDataReady, syncNow])

  useEffect(() => {
    if (!weather || hasSavedNotifications.current || notifications.length > 0) return
    if (cloudUser && cloudSyncEnabled && !cloudDataReady) return
    hasSavedNotifications.current = true
    const now = new Date().toISOString()
    setNotifications([
      { id: crypto.randomUUID(), title: 'Weather information loaded', message: `Forecast information for ${weather.city.name} is available. Verify official local alerts.`, category: 'weather', isRead: false, createdAt: now },
      { id: crypto.randomUUID(), title: 'Preparedness checklist', message: 'Review your completion progress and remaining winter tasks.', category: 'checklist', isRead: false, createdAt: now },
      { id: crypto.randomUUID(), title: 'Preparedness plan', message: 'Generate or review a plan for your selected activity and weather.', category: 'plan', isRead: false, createdAt: now },
    ])
  }, [weather, notifications.length, cloudUser, cloudSyncEnabled, cloudDataReady])

  useEffect(() => {
    const alertNotifications = [
      ...officialAlerts.map(alert => ({
        id: `official-${alert.id}`,
        title: `${alert.title} — ${alert.severity}`,
        message: `${alert.authority}: ${alert.area}. ${alert.instructions}`,
        category: 'weather',
        isRead: false,
        createdAt: alert.issuedAt ?? alert.updatedAt ?? new Date().toISOString(),
      })),
      ...advisories.map(advisory => ({
        id: advisory.id,
        title: advisory.title,
        message: `${advisory.details} ${advisory.factors.join('. ')}`,
        category: 'weather',
        isRead: false,
        createdAt: weather?.dataTimestamp ? `${weather.dataTimestamp}:00` : new Date().toISOString(),
      })),
    ]
    if (!alertNotifications.length) return
    setNotifications(current => {
      const ids = new Set(current.map(item => item.id))
      const additions = alertNotifications.filter(item => !ids.has(item.id))
      return additions.length ? [...additions, ...current].slice(0, 50) : current
    })
  }, [officialAlerts, advisories, weather?.dataTimestamp])

  useEffect(() => {
    if (!('Notification' in window) || Notification.permission !== 'granted') return
    const notifiedKey = 'frostguard.weather.browser-notified'
    const current = loadJson<string[]>(notifiedKey, [])
    const entries = [
      ...officialAlerts.map(alert => ({ id: `official-${alert.id}`, title: `${alert.title} — ${alert.severity}`, body: `${alert.authority}: ${alert.area}` })),
      ...advisories.map(advisory => ({ id: advisory.id, title: advisory.title, body: `${advisory.location}. ${advisory.details}` })),
    ]
    const unseen = entries.filter(entry => !current.includes(entry.id))
    if (!unseen.length) return
    unseen.slice(0, 3).forEach(entry => new Notification(entry.title, { body: entry.body, tag: entry.id }))
    saveJson(notifiedKey, [...new Set([...current, ...entries.map(entry => entry.id)])].slice(-100))
  }, [officialAlerts, advisories])

  useEffect(() => {
    const receive = (event: Event) => {
      const remote = (event as CustomEvent<AppNotification[]>).detail
      if (Array.isArray(remote)) {
        if (remote.length > 0) hasSavedNotifications.current = true
        setNotifications(current => JSON.stringify(current) === JSON.stringify(remote) ? current : remote)
      }
    }
    window.addEventListener('frostguard:notifications-sync', receive)
    return () => window.removeEventListener('frostguard:notifications-sync', receive)
  }, [])

  useEffect(() => {
    if (!cloudDataReady) return
    const remote = loadJson<AppNotification[]>(KEYS.notifications, [])
    if (remote.length > 0 || hasSavedNotifications.current) {
      hasSavedNotifications.current = true
      setNotifications(current => JSON.stringify(current) === JSON.stringify(remote) ? current : remote)
    }
  }, [cloudDataReady])

  useEffect(() => {
    const receive = (event: Event) => {
      const remote = (event as CustomEvent<{ theme: Theme; temperature_unit: string; reduced_motion: boolean; selected_city: City | null }>).detail
      if (!remote) return
      setPrefs(current => current.theme === remote.theme
        && current.unit === remote.temperature_unit
        && current.reduced === remote.reduced_motion
        && (!remote.selected_city || (current.city.latitude === remote.selected_city.latitude && current.city.longitude === remote.selected_city.longitude))
        ? current
        : {
          ...current,
          theme: remote.theme,
          unit: remote.temperature_unit as Prefs['unit'],
          reduced: remote.reduced_motion,
          ...(remote.selected_city ? { city: remote.selected_city } : {}),
        })
      if (remote.selected_city
        && (locationContext.activeCity?.latitude !== remote.selected_city.latitude || locationContext.activeCity?.longitude !== remote.selected_city.longitude)) {
        selectGlobalCity(remote.selected_city, 'saved')
      }
    }
    window.addEventListener('frostguard:preferences-sync', receive)
    return () => window.removeEventListener('frostguard:preferences-sync', receive)
  }, [locationContext.activeCity?.latitude, locationContext.activeCity?.longitude, selectGlobalCity, setPrefs])

  useEffect(() => {
    const close = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && showOnboarding) {
        saveJson(KEYS.onboarding, true)
        setShowOnboarding(false)
      }
    }
    window.addEventListener('keydown', close)
    return () => window.removeEventListener('keydown', close)
  }, [showOnboarding])

  useEffect(() => {
    if (!activeCity) return
    setPrefs(current => current.city.latitude === activeCity.latitude && current.city.longitude === activeCity.longitude
      ? current
      : { ...current, city: activeCity })
  }, [activeCity, setPrefs])

  useEffect(() => {
    if (!cityQuery.trim()) {
      setCityResults([])
      setCitySearchIndex(-1)
      return
    }
    const controller = new AbortController()
    const timer = window.setTimeout(async () => {
      try { setCityResults(await searchCities(cityQuery, controller.signal)) } catch { if (!controller.signal.aborted) setCityResults([]) }
    }, 350)
    return () => { window.clearTimeout(timer); controller.abort() }
  }, [cityQuery])

  const selectCity = (city: City) => {
    selectGlobalCity(city, 'city')
    setCityQuery('')
    setCityResults([])
    setCitySearchIndex(-1)
  }
  const conversion = (n: number | null) => n == null ? '--' : prefs.unit === 'fahrenheit' ? Math.round(n * 9 / 5 + 32) : Math.round(n)
  const unit = prefs.unit === 'fahrenheit' ? '°F' : '°C'
  const nav = [
    ['/app', 'Overview', Home], ['/app/weather', 'Weather', ThermometerSnowflake],
    ['/app/checklist', 'Checklist', Check], ['/app/plan', 'Winter plan', ClipboardList], ['/app/map', 'Safety map', Map],
    ['/app/assistant', 'AI assistant', MessageCircle], ['/app/sos', 'SOS demo', AlertTriangle],
    ['/app/community', 'Community', HeartPulse], ['/app/resources', 'Resources', BookOpen],
  ] as const

  return (
    <div className="app-shell">
      {showOnboarding && <div className="onboarding-backdrop" role="dialog" aria-modal="true" aria-labelledby="onboarding-title"><div className="onboarding-modal">
        <div className="onboarding-progress">{[0, 1, 2].map(step => <span className={step === onboardingStep ? 'active' : ''} key={step} />)}</div>
        <div className="onboarding-step"><Logo /><p className="eyebrow">WELCOME TO FROSTGUARD AI</p><h2 id="onboarding-title">{[
          'Understand winter weather risks.',
          'Build a personalized preparedness plan.',
          'Explore guidance and emergency simulations.',
        ][onboardingStep]}</h2><p>{[
          'View current conditions and transparent educational indicators.',
          'Choose an activity and turn weather factors into practical actions.',
          'Use the checklist, map, and clearly labeled simulations without registration.',
        ][onboardingStep]}</p></div>
        <div className="onboarding-actions"><button className="text-link" onClick={() => { saveJson(KEYS.onboarding, true); setShowOnboarding(false) }}>Skip</button>{onboardingStep < 2 ? <button className="primary-btn" onClick={() => setOnboardingStep(step => step + 1)}>Next <ChevronRight /></button> : <button className="primary-btn" onClick={() => { saveJson(KEYS.onboarding, true); setShowOnboarding(false); navigate('/app/plan') }}>Build my plan <ChevronRight /></button>}</div>
      </div></div>}
      {showLocationPrompt && !showOnboarding && <div className="onboarding-backdrop" role="dialog" aria-modal="true" aria-labelledby="location-prompt-title"><div className="onboarding-modal location-prompt">
        <div className="onboarding-step">
          <Logo />
          <p className="eyebrow">LOCATION & WEATHER</p>
          <h2 id="location-prompt-title">Get weather and winter safety information for your current location.</h2>
          <p>We will use precise coordinates only to update weather, winter risk, and the map. Open-Meteo receives your coordinates for weather, while the optional reverse-geocoding provider identifies a locality. Coordinates are not permanently stored in Supabase.</p>
        </div>
        {locationContext.error && <p className="map-message" role="status">{locationContext.error}</p>}
        <div className="location-prompt-actions">
          <button className="primary-btn" onClick={() => { saveJson(KEYS.locationPrompt, true); setShowLocationPrompt(false); requestLocation() }}><LocateFixed /> Use my location</button>
          <button className="secondary-btn" onClick={() => { saveJson(KEYS.locationPrompt, true); setShowLocationPrompt(false); document.querySelector<HTMLInputElement>('.city-search input')?.focus() }}>Choose a city manually</button>
          <button className="text-link" onClick={() => { saveJson(KEYS.locationPrompt, true); setShowLocationPrompt(false) }}>Not now</button>
        </div>
      </div></div>}
      <aside className={`sidebar ${mobileMenu ? 'open' : ''}`}>
        <div className="sidebar-head"><Logo /><button className="icon-btn close-mobile" aria-label="Close navigation" onClick={() => setMobileMenu(false)}><X /></button></div>
        <nav>
          {nav.map(([to, label, Icon]) => <NavLink key={to} to={to} end={to === '/app'} onClick={() => setMobileMenu(false)}><Icon /><span>{label}</span></NavLink>)}
        </nav>
        <div className="sidebar-foot">
          <NavLink to="/app/settings"><Settings /><span>Settings</span></NavLink>
        </div>
      </aside>
      {mobileMenu && <button className="scrim" aria-label="Close menu" onClick={() => setMobileMenu(false)} />}
      <main>
        <header className="topbar">
          <button className="icon-btn menu-button" aria-label="Open navigation" onClick={() => setMobileMenu(true)}><Menu /></button>
          <div className="city-search">
            <Compass />
            <input
              aria-label="Search city"
              role="combobox"
              aria-expanded={cityResults.length > 0}
              aria-controls="city-search-results"
              aria-activedescendant={citySearchIndex >= 0 ? `city-result-${citySearchIndex}` : undefined}
              value={cityQuery}
              onChange={e => { setCityQuery(e.target.value); setCitySearchIndex(-1) }}
              onKeyDown={event => {
                if (event.key === 'ArrowDown' && cityResults.length) {
                  event.preventDefault()
                  setCitySearchIndex(index => (index + 1) % cityResults.length)
                } else if (event.key === 'ArrowUp' && cityResults.length) {
                  event.preventDefault()
                  setCitySearchIndex(index => index <= 0 ? cityResults.length - 1 : index - 1)
                } else if (event.key === 'Enter' && citySearchIndex >= 0 && cityResults[citySearchIndex]) {
                  event.preventDefault()
                  selectCity(cityResults[citySearchIndex])
                } else if (event.key === 'Escape') {
                  setCityResults([])
                  setCitySearchIndex(-1)
                }
              }}
              placeholder="Search city worldwide"
            />
            {cityResults.length > 0 && <div className="search-results" id="city-search-results" role="listbox">
              {cityResults.map((city, index) => <button id={`city-result-${index}`} role="option" aria-selected={citySearchIndex === index} key={`${city.name}-${city.latitude}-${city.longitude}`} onClick={() => selectCity(city)}><strong>{city.name}</strong><span>{city.district ? `${city.district}, ` : city.admin1 ? `${city.admin1}, ` : ''}{city.country}</span></button>)}
            </div>}
          </div>
          <button className="location-label" onClick={() => navigate('/app/map')}><span className="live-dot" />{activeCity?.name ?? 'Location not selected'}</button>
          <div className="top-actions">
            <button className="icon-btn notification-button" title="Notifications" aria-expanded={notificationsOpen} onClick={() => setNotificationsOpen(open => !open)}><Bell />{notifications.some(item => !item.isRead) && <span className="notification-dot" />}</button>
            <button className="icon-btn" title="Theme" onClick={() => setPrefs(p => ({ ...p, theme: p.theme === 'dark' ? 'light' : 'dark' }))}>{prefs.theme === 'dark' ? <Sun /> : <Moon />}</button>
            <button className="icon-btn" title="Settings" onClick={() => navigate('/app/settings')}><Settings /></button>
          </div>
        </header>
        {notificationsOpen && <div className="notification-panel" role="region" aria-label="Notifications"><div className="card-head"><div><span>NOTIFICATIONS</span><h3>Winter readiness</h3></div><button className="icon-btn" aria-label="Close notifications" onClick={() => setNotificationsOpen(false)}><X /></button></div>{notifications.length === 0 ? <div className="notification-empty"><Bell /><p>No notifications</p></div> : <><div className="notification-list">{notifications.map(item => <button key={item.id} onClick={() => {
          setNotifications(current => current.map(notification => notification.id === item.id ? { ...notification, isRead: true } : notification))
          if (item.category === 'checklist') navigate('/app/checklist')
          if (item.category === 'plan') navigate('/app/plan')
          if (item.category === 'weather') navigate('/app/weather')
        }}><Info /><div><b>{item.title}</b><p>{item.message}</p><small>{new Date(item.createdAt).toLocaleString()}</small></div></button>)}</div><div className="notification-actions"><button className="text-link" onClick={() => setNotifications(current => current.map(item => ({ ...item, isRead: true })))}>Mark all as read</button><button className="text-link" onClick={() => setNotifications([])}>Clear notifications</button></div></>}</div>}
        <div className="content">
          <div key={location.pathname} className={`route-enter${prefs.reduced ? ' reduced' : ''}`}>
            <Routes>
              <Route path="" element={<Dashboard weather={weather} city={activeCity} loading={loadingWeather} weatherStatus={weatherStatus} unit={unit} convert={conversion} onRefresh={() => void refreshWeather(true)} officialAlerts={officialAlerts} officialAlertStatus={officialAlertStatus} advisories={advisories} />} />
              <Route path="weather" element={<WeatherPage weather={weather} loading={loadingWeather} checkedAt={lastWeatherCheckedAt} nextRefreshAt={nextWeatherRefreshAt} weatherStatus={weatherStatus} refreshWeather={() => refreshWeather(true)} unit={unit} convert={conversion} officialAlerts={officialAlerts} officialAlertStatus={officialAlertStatus} advisories={advisories} />} />
              <Route path="checklist" element={<ChecklistPage />} />
              <Route path="plan" element={<PlanPage weather={weather} />} />
              <Route path="map" element={<Suspense fallback={<PageLoading />}><SafetyMap city={activeCity} onCityChange={selectGlobalCity} /></Suspense>} />
              <Route path="assistant" element={<AssistantPage />} />
              <Route path="sos" element={<SOSPage weather={weather} />} />
              <Route path="community" element={<CommunityPage />} />
              <Route path="resources" element={<ResourcesPage />} />
              <Route path="settings" element={<SettingsPage prefs={prefs} setPrefs={setPrefs} />} />
            </Routes>
          </div>
        </div>
      </main>
      <nav className="bottom-nav">
        {[['/app', 'Overview', Home], ['/app/weather', 'Weather', ThermometerSnowflake], ['/app/checklist', 'Checklist', Check], ['/app/map', 'Map', Map], ['/app/assistant', 'Assistant', MessageCircle]].map(([to, label, Icon]: any) => <NavLink key={to} to={to} end={to === '/app'}><Icon /><span>{label}</span></NavLink>)}
      </nav>
    </div>
  )
}

function PageLoading() { return <div className="page-loading"><span /><span /><span /></div> }

function DeferredWeatherChart({ data, metricLabel, metric, setMetric }: {
  data: { time: string; value: number | null }[]
  metricLabel: string
  metric: 'temperature' | 'precipitation' | 'snowfall' | 'wind' | 'uv'
  setMetric: Dispatch<SetStateAction<'temperature' | 'precipitation' | 'snowfall' | 'wind' | 'uv'>>
}) {
  const ref = useRef<HTMLElement>(null)
  const [visible, setVisible] = useState(false)
  useEffect(() => {
    if (!ref.current || !('IntersectionObserver' in window)) {
      setVisible(true)
      return
    }
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        setVisible(true)
        observer.disconnect()
      }
    }, { rootMargin: '240px' })
    observer.observe(ref.current)
    return () => observer.disconnect()
  }, [])
  return <article ref={ref} className="card wide-chart"><div className="card-head"><div><span>FORECAST DETAIL</span><h3>{metricLabel}</h3></div><div className="segmented" aria-label="Weather chart metric">{(['temperature', 'precipitation', 'snowfall', 'wind', 'uv'] as const).map(value => <button key={value} className={metric === value ? 'active' : ''} aria-pressed={metric === value} onClick={() => setMetric(value)}>{value === 'uv' ? 'UV' : value}</button>)}</div></div>{visible ? <Suspense fallback={<PageLoading />}><WeatherCharts variant="line" data={data} dataKey="value" tall color="#8B5CF6" /></Suspense> : <div className="chart-placeholder" aria-label="Weather chart loading"><span /><span /><span /><span /><span /></div>}</article>
}

function formatWeatherDataTime(weather: WeatherData) {
  if (weather.dataTimestamp) {
    const localTimestamp = weather.dataTimestamp.replace('T', ' ')
    return `${localTimestamp}${weather.city.timezone ? ` ${weather.city.timezone}` : ''}`
  }
  try {
    return new Date(weather.fetchedAt).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      timeZone: weather.city.timezone,
    })
  } catch {
    return new Date(weather.fetchedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  }
}

function weatherLabel(code: number) {
  return weatherCodeDescription(code)
}

function weatherIcon(code: number, isDay: number | null = 1) {
  if (![0, 1, 2, 3, 45, 48, 51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 71, 73, 75, 77, 80, 81, 82, 85, 86, 95, 96, 97, 99].includes(code)) return Info
  if (code === 0) return isDay === 0 ? Moon : Sun
  if ([1, 2].includes(code)) return isDay === 0 ? Cloud : CloudSun
  if (code === 3) return Cloud
  if (code === 45 || code === 48) return CloudFog
  if ([51, 53, 55, 56, 57].includes(code)) return CloudDrizzle
  if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return CloudRain
  if ([71, 73, 75, 77, 85, 86].includes(code)) return CloudSnow
  if ([95, 96, 97, 99].includes(code)) return CloudLightning
  return CloudSun
}

function weatherSceneClass(code: number, isDay: number | null = 1) {
  if (![0, 1, 2, 3, 45, 48, 51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 71, 73, 75, 77, 80, 81, 82, 85, 86, 95, 96, 97, 99].includes(code)) return 'weather-unknown'
  if ([71, 73, 75, 77, 85, 86].includes(code)) return 'weather-snow'
  if ([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return 'weather-rain'
  if ([95, 96, 97, 99].includes(code)) return 'weather-storm'
  if ([45, 48].includes(code)) return 'weather-fog'
  if (code >= 1 && code <= 3) return 'weather-cloudy'
  return isDay === 0 ? 'weather-night' : 'weather-clear'
}

function WeatherStatus({ weather, checkedAt, nextRefreshAt, weatherStatus }: { weather: WeatherData | null; checkedAt: number | null; nextRefreshAt: number | null; weatherStatus: 'live' | 'updating' | 'cached' | 'offline' | 'unavailable' }) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [])
  if (!weather) return null
  const secondsRemaining = nextRefreshAt ? Math.max(0, Math.ceil((nextRefreshAt - now) / 1000)) : null
  const refreshLabel = weatherStatus === 'offline'
    ? 'Refresh paused offline'
    : secondsRemaining === null
      ? 'Next check pending'
      : `Next check in ${Math.floor(secondsRemaining / 60)}:${String(secondsRemaining % 60).padStart(2, '0')}`
  return <div className="weather-status" aria-live="polite">
    {weather.demo ? <span className="demo-badge">DEMO DATA</span> : weather.cached ? <span className="demo-badge muted">CACHED</span> : <span className="live-badge">LIVE</span>}
    <span>Data: {formatWeatherDataTime(weather)}</span>
    {checkedAt && <span>Checked {new Date(checkedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>}
    <span className="weather-next-refresh">{refreshLabel}</span>
  </div>
}

function Dashboard({ weather, city, loading, weatherStatus, unit, convert, onRefresh, officialAlerts, officialAlertStatus, advisories }: { weather: WeatherData | null; city: City | null; loading: boolean; weatherStatus: 'live' | 'updating' | 'cached' | 'offline' | 'unavailable'; unit: string; convert: (n: number | null) => number | string; onRefresh: () => void; officialAlerts: OfficialWeatherAlert[]; officialAlertStatus: 'live' | 'unavailable'; advisories: WeatherAdvisory[] }) {
  const navigate = useNavigate()
  const checklist = loadJson<Array<{ done?: boolean }>>(KEYS.checklist, [])
  const completed = checklist.filter(item => item.done).length
  const total = checklist.length || 1
  const preparedness = Math.round(completed / total * 100)
  const risk = assessWinterRisk(weather ?? {})
  const tomorrow = weather?.daily[1]
  const greetingHour = weather?.city.timezone
    ? Number(new Intl.DateTimeFormat('en-US', { hour: 'numeric', hourCycle: 'h23', timeZone: weather.city.timezone }).format(new Date()))
    : new Date().getHours()
  const greeting = greetingHour < 12 ? 'Good morning' : greetingHour < 18 ? 'Good afternoon' : 'Good evening'
  const CurrentWeatherIcon = weatherIcon(weather?.code ?? 0, weather?.isDay ?? 1)
  const freshness = loading || weatherStatus === 'updating'
    ? 'UPDATING'
    : weather && !weather.cached && weatherStatus === 'live'
      ? 'LIVE'
      : weather
        ? 'CACHED'
        : weatherStatus === 'offline' ? 'OFFLINE' : 'UNAVAILABLE'
  const riskColor = risk.level === 'Low' ? 'success' : risk.level === 'Moderate' ? 'warning' : risk.level === 'Unknown' ? 'muted' : 'danger'
  return <div className="dashboard">
    <div className="page-heading"><div><p className="eyebrow">WINTER SAFETY OVERVIEW</p><h1>{greeting}, stay prepared.</h1></div><div className="heading-actions"><button className="icon-btn" onClick={onRefresh} aria-label="Refresh weather" title="Refresh weather"><RefreshCw /></button></div></div>
    <h2 className="sr-only">Weather and preparedness overview</h2>
    <section className="weather-grid">
      <article className={`card hero-weather weather-scene ${weatherSceneClass(weather?.code ?? 0, weather?.isDay ?? 1)}`}>
        <div className="card-head"><div><span>CURRENT WEATHER</span><h3>{weather?.city.name ?? city?.name ?? 'Location not selected'}</h3></div><div className="weather-header-meta"><span className={freshness === 'LIVE' ? 'live-badge' : 'demo-badge muted'} role={loading ? 'status' : undefined}>{!city ? 'CHOOSE LOCATION' : freshness}</span><CurrentWeatherIcon /></div></div>
        <div className="temperature"><strong>{convert(weather?.temperature ?? null)}{unit}</strong><div><b>{weather ? weatherLabel(weather.code) : 'Conditions unavailable'}</b><span>Feels like {convert(weather?.apparent ?? null)}{unit}</span></div></div>
        <div className="weather-metrics">
          <div><span>Humidity</span><b>{weather?.humidity ?? '--'}%</b></div><div><span>Wind</span><b>{weather?.wind ?? '--'} km/h</b></div>
          <div><span>Snowfall</span><b>{weather?.snowfall ?? '--'} cm</b></div><div><span>Precipitation</span><b>{weather?.precipitation ?? '--'} mm</b></div>
        </div>
      </article>
      <article className={`card risk-card ${riskColor}`}>
        <div className="card-head"><div><span>WINTER RISK</span><h3>Educational estimate</h3></div><Shield /></div>
        <div className="risk-ring" role="img" aria-label={`${risk.level} educational winter risk, score ${risk.score} out of 10`} style={{ background: `conic-gradient(${risk.level === 'Low' ? 'var(--success)' : risk.level === 'Moderate' ? 'var(--warning)' : risk.level === 'Unknown' ? 'var(--muted)' : 'var(--danger)'} 0 ${Math.min(100, risk.score * 10)}%, rgba(148,163,184,.12) ${Math.min(100, risk.score * 10)}%)` }}><div><strong>{risk.level}</strong><span>{risk.score}/10</span></div></div>
        <p>{risk.factors[0]}</p>
        <button className="text-link" onClick={() => navigate('/app/weather')}>View risk details <ChevronRight /></button>
      </article>
      <article className="card alerts-summary">
        <div className="card-head"><div><span>WEATHER ALERTS</span><h3>{officialAlerts.length + advisories.length} active</h3></div><Bell /></div>
        {officialAlerts.length > 0
          ? officialAlerts.slice(0, 2).map(alert => <p key={alert.id}><strong>{alert.title}</strong> · {alert.authority}</p>)
          : advisories.length > 0
            ? advisories.slice(0, 2).map(advisory => <p key={advisory.id}><strong>{advisory.title}</strong> · FrostGuard advisory</p>)
            : <p>{officialAlertStatus === 'live' ? 'No applicable official warnings confirmed.' : 'Official alerts unavailable.'}</p>}
        <button className="text-link" onClick={() => navigate('/app/weather')}>View weather alerts <ChevronRight /></button>
      </article>
    </section>
    <section className="dashboard-grid">
      <article className="card preparedness">
        <div className="card-head"><div><span>PREPAREDNESS</span><h3>Safety checklist</h3></div><span className="progress-number">{preparedness}%</span></div>
        <div className="progress"><span style={{ width: `${preparedness}%` }} /></div>
        <p>{completed} items completed. Complete essential tasks before severe weather.</p>
        <button className="secondary-btn" onClick={() => navigate('/app/checklist')}>Open checklist</button>
      </article>
      <article className="card forecast-card">
        <div className="card-head"><div><span>TOMORROW</span><h3>Forecast preview</h3></div>{tomorrow && (() => { const Icon = weatherIcon(tomorrow.code); return <Icon /> })()}</div>
        <p>{tomorrow ? `${weatherLabel(tomorrow.code)} · ${convert(tomorrow.min)}${unit} to ${convert(tomorrow.max)}${unit}` : 'Forecast unavailable.'}</p>
        <button className="text-link" onClick={() => navigate('/app/weather')}>View detailed forecast <ChevronRight /></button>
      </article>
      <article className="card quick-card">
        <div className="card-head"><div><span>QUICK ACTIONS</span><h3>Stay ready</h3></div></div>
        <button onClick={() => navigate('/app/assistant')}><MessageCircle /><span><b>Ask safety assistant</b><small>Get educational guidance</small></span><ChevronRight /></button>
        <button onClick={() => navigate('/app/sos')}><AlertTriangle /><span><b>Run SOS simulation</b><small>No real services contacted</small></span><ChevronRight /></button>
      </article>
    </section>
  </div>
}

function Landing() {
  const navigate = useNavigate()
  return <div className="landing">
    <nav className="landing-nav"><Logo /><div><a href="#features">Features</a><a href="#how">How it works</a><a href="#faq">FAQ</a><button className="primary-btn" onClick={() => navigate('/app')}>Open app</button></div></nav>
    <main>
      <header className="hero">
        <div className="hero-copy"><span className="winter-pill"><CloudSnow /> WINTER SAFETY INTELLIGENCE</span><h1>Winter is unpredictable.<br /><em>Your safety shouldn't be.</em></h1><p>Real-time weather intelligence, practical winter preparedness, and safety guidance — built to help you stay warm, aware, and prepared.</p><div className="hero-actions"><button className="primary-btn" onClick={() => navigate('/app')}>Get Started <ChevronRight /></button><a className="secondary-btn" href="#features">Explore Features</a></div></div>
        <div className="hero-preview"><div className="preview-orbit" /><div className="preview-card"><div className="preview-top"><Logo /><span>ILLUSTRATIVE DEMO</span></div><div className="preview-weather"><CloudSnow /><div><strong>-3°C</strong><span>Illustrative location</span></div></div><div className="preview-risk"><Shield /><div><b>Moderate</b><span>Illustrative educational estimate</span></div></div><div className="preview-chart preview-bars" aria-label="Illustrative temperature chart"><span style={{ height: '34%' }} /><span style={{ height: '58%' }} /><span style={{ height: '48%' }} /><span style={{ height: '72%' }} /><span style={{ height: '62%' }} /><span style={{ height: '82%' }} /><span style={{ height: '92%' }} /></div></div></div>
      </header>
      <section className="feature-band" id="features"><p>Built for winter readiness</p><div><article><Shield /><h2>Know the risks</h2><span>Transparent weather risk estimates</span></article><article><Check /><h2>Prepare with confidence</h2><span>Actionable safety checklists</span></article><article><Map /><h2>Explore safely</h2><span>Consent-based location tools</span></article><article><MessageCircle /><h2>Get guidance</h2><span>Educational offline safety assistant</span></article></div></section>
      <section className="how-section" id="how"><p className="eyebrow">HOW IT WORKS</p><h2>Three steps toward better winter readiness</h2><div><article><b>01</b><h3>Check conditions</h3><p>View live weather and a clearly labeled educational risk estimate.</p></article><article><b>02</b><h3>Prepare essentials</h3><p>Track home, travel, vehicle, and family preparedness tasks.</p></article><article><b>03</b><h3>Practice calmly</h3><p>Use clearly identified simulations to understand response planning.</p></article></div></section>
      <section className="faq" id="faq"><p className="eyebrow">FAQ</p><h2>Transparent by design</h2><details open><summary>Does FrostGuard replace emergency services?</summary><p>No. FrostGuard is an educational preparedness platform. Real emergencies require official local emergency services.</p></details><details><summary>Does it work without an AI API key?</summary><p>Yes. A predefined offline Safety Guide remains available when Gemini is not configured.</p></details><details><summary>Where does weather data come from?</summary><p>Forecasts and geocoding are provided by Open-Meteo. Data availability and accuracy may vary.</p></details></section>
    </main>
    <footer><Logo /><div><span>Hackstead: Winterfest 2026</span><a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Weather by Open-Meteo</a><a href="/app">Privacy & safety</a></div><p>Educational use only. Verify conditions through official local sources.</p></footer>
  </div>
}

function WeatherPage({ weather, loading, checkedAt, nextRefreshAt, weatherStatus, refreshWeather, unit, convert, officialAlerts, officialAlertStatus, advisories }: { weather: WeatherData | null; loading: boolean; checkedAt: number | null; nextRefreshAt: number | null; weatherStatus: 'live' | 'updating' | 'cached' | 'offline' | 'unavailable'; refreshWeather: () => Promise<void>; unit: string; convert: (n: number | null) => number | string; officialAlerts: OfficialWeatherAlert[]; officialAlertStatus: 'live' | 'unavailable'; advisories: WeatherAdvisory[] }) {
  const [selectedDate, setSelectedDate] = useState('')
  const [metric, setMetric] = useState<'temperature' | 'precipitation' | 'snowfall' | 'wind' | 'uv'>('temperature')
  useEffect(() => {
    if (weather?.daily[0]) setSelectedDate(weather.daily[0].date)
  }, [weather?.city.latitude, weather?.city.longitude, weather?.daily[0]?.date])
  const risk = assessWinterRisk(weather ?? {})
  const selectedHours = weather?.hourly.filter(hour => hour.time.slice(0, 10) === selectedDate).slice(0, 24) ?? []
  const metricLabel = metric === 'temperature' ? `Temperature (${unit})` : metric === 'precipitation' ? 'Precipitation (mm)' : metric === 'snowfall' ? 'Snowfall (cm)' : metric === 'wind' ? 'Wind (km/h)' : 'UV index'
  const metricValue = (hour: WeatherData['hourly'][number]) => {
    if (metric === 'temperature') return hour.temperature == null ? null : Number(convert(hour.temperature))
    if (metric === 'precipitation') return hour.precipitation ?? null
    if (metric === 'snowfall') return hour.snowfall ?? null
    if (metric === 'wind') return hour.wind ?? null
    return hour.uvIndex ?? null
  }
  const chartData = selectedHours.map(hour => ({ time: hour.time.slice(11, 16), value: metricValue(hour) }))
  const ConditionIcon = weatherIcon(weather?.code ?? 0, weather?.isDay ?? 1)
  return <div><div className="page-heading"><div><p className="eyebrow">WEATHER INTELLIGENCE</p><h1>Local winter conditions</h1></div><div className="heading-actions"><WeatherStatus weather={weather} checkedAt={checkedAt} nextRefreshAt={nextRefreshAt} weatherStatus={weatherStatus} /><button className="secondary-btn" onClick={() => void refreshWeather()} disabled={loading}><RefreshCw /> Refresh weather</button></div></div>
    <h2 className="sr-only">Current conditions and forecast</h2>
    <article className={`card current-weather-details weather-scene ${weatherSceneClass(weather?.code ?? 0, weather?.isDay ?? 1)}`}>
      <div className="card-head"><div><span>CURRENT CONDITIONS</span><h3>{weather?.city.name ?? 'Location unavailable'}</h3></div><div className="weather-header-meta">{loading && <span className="weather-loading" role="status">Updating weather…</span>}<ConditionIcon /></div></div>
      <div className="temperature"><strong>{convert(weather?.temperature ?? null)}{unit}</strong><div><b>{weather ? weatherLabel(weather.code) : 'Unavailable'}</b><span>Feels like {convert(weather?.apparent ?? null)}{unit}</span></div></div>
      <div className="weather-metrics">
        <div><span>Humidity</span><b>{weather?.humidity ?? '--'}%</b></div>
        <div><span>Wind</span><b>{weather?.wind ?? '--'} km/h</b></div>
        <div><span>Gusts</span><b>{weather?.gust ?? '--'} km/h</b></div>
        <div><span>Wind direction</span><b>{weather?.windDirection == null ? '--' : `${weather.windDirection}°`}</b></div>
        <div><span>Rain</span><b>{weather?.rain ?? '--'} mm</b></div>
        <div><span>Showers</span><b>{weather?.showers ?? '--'} mm</b></div>
        <div><span>Snowfall</span><b>{weather?.snowfall ?? '--'} cm</b></div>
        <div><span>Precipitation</span><b>{weather?.precipitation ?? '--'} mm</b></div>
        <div><span>Precipitation probability</span><b>{weather?.precipProbability ?? '--'}%</b></div>
        <div><span>Surface pressure</span><b>{weather?.pressure == null ? '--' : `${Math.round(weather.pressure)} hPa`}</b></div>
        <div><span>Visibility</span><b>{weather?.visibility == null ? '--' : `${(weather.visibility / 1000).toFixed(1)} km`}</b></div>
        <div><span>UV index</span><b>{weather?.uvIndex ?? '--'}</b></div>
      </div>
      {weather && <p className="small-note">Provider data time: {formatWeatherDataTime(weather)} · Grid {weather.providerLatitude?.toFixed(4) ?? '--'}, {weather.providerLongitude?.toFixed(4) ?? '--'} · Elevation {weather.elevation == null ? '--' : `${weather.elevation} m`} · Sunrise {weather.sunrise?.slice(11, 16) ?? '--'} · Sunset {weather.sunset?.slice(11, 16) ?? '--'} · Open-Meteo forecast; verify official local alerts.</p>}
    </article>
    <section className="weather-alerts-section" aria-label="Weather alerts">
      <div className="card-head"><div><span>WEATHER ALERTS</span><h3>{officialAlerts.length + advisories.length} active</h3></div><Bell /></div>
      {officialAlerts.map(alert => <article className="card weather-alert official" key={alert.id}><div><span className="alert-severity">{alert.severity}</span><h3>{alert.title}</h3><p><strong>{alert.authority}</strong> · {alert.area}</p><p>{alert.instructions}</p><small>{alert.issuedAt ? `Issued ${alert.issuedAt}` : 'Issue time unavailable'}{alert.updatedAt ? ` · Updated ${alert.updatedAt}` : ''}</small><a href={alert.sourceUrl} target="_blank" rel="noreferrer">View official source <ChevronRight /></a></div></article>)}
      {advisories.map(advisory => <article className="card weather-alert advisory" key={advisory.id}><div><span className="alert-severity">{advisory.severity}</span><h3>{advisory.title}</h3><p>{advisory.location}</p><p>{advisory.details}</p><ul>{advisory.factors.map(factor => <li key={factor}>{factor}</li>)}</ul></div></article>)}
      {officialAlerts.length === 0 && advisories.length === 0 && <article className="card weather-alert"><p>{officialAlertStatus === 'live' ? 'No applicable official warnings confirmed.' : 'Official alerts unavailable.'}</p></article>}
    </section>
    <div className="weather-page-grid"><article className="card"><div className="card-head"><div><span>{weather?.daily.length === 10 ? '10-DAY OUTLOOK' : 'FORECAST OUTLOOK'}</span><h3>{weather?.city.name ?? 'Forecast unavailable'}</h3></div></div><div className="forecast-row">{weather?.daily.map(day => { const Icon = weatherIcon(day.code); return <button type="button" className={`forecast-day ${selectedDate === day.date ? 'active' : ''}`} aria-pressed={selectedDate === day.date} key={day.date} onClick={() => setSelectedDate(day.date)}><b>{new Date(`${day.date}T12:00:00Z`).toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' })}</b><Icon /><strong>{convert(day.max)}°</strong><span>{convert(day.min)}°</span><small>{day.precipProbability ?? '--'}% precip.</small><small>{day.precip ?? '--'} mm rain · {day.snowfall ?? '--'} cm snow</small><small>{day.wind ?? '--'} km/h wind</small></button> })}</div><p className="small-note">Longer-range forecasts may be less certain. Open-Meteo Best Match model selection is used where available.</p></article>
      <article className="card"><div className="card-head"><div><span>RISK ASSESSMENT</span><h3>{risk.level} risk</h3></div><Shield /></div><p className="risk-notice">Educational estimate only—not an official emergency warning.</p><ul className="factor-list">{risk.factors.map(f => <li key={f}><Info />{f}</li>)}</ul><h4>Suggested actions</h4><ul>{risk.actions.map(a => <li key={a}><Check />{a}</li>)}</ul><a className="official-link" href="https://www.weather.gov/" target="_blank" rel="noreferrer">Official weather & emergency information <ChevronRight /></a></article></div>
    <article className="card hourly-forecast-card"><div className="card-head"><div><span>SELECTED DAY · {selectedDate || '—'}</span><h3>Hourly forecast</h3></div></div><div className="forecast-row hourly-row">{selectedHours.map(hour => { const Icon = weatherIcon(hour.code, hour.isDay ?? 1); return <div key={hour.time}><b>{hour.time.slice(11, 16)}</b><Icon /><strong>{convert(hour.temperature)}°</strong><span>{hour.precipProbability ?? '--'}% precip.</span><small>{hour.rain ?? '--'} mm rain · {hour.snowfall ?? '--'} cm snow</small></div> })}</div>{selectedHours.length === 0 && <p className="small-note">Hourly forecast unavailable for the selected date.</p>}</article>
    <DeferredWeatherChart data={chartData} metricLabel={metricLabel} metric={metric} setMetric={setMetric} />
  </div>
}

type PlanItem = { id: string; title: string; detail: string; done: boolean }
type SavedPlan = {
  cloudId?: string
  activity: string
  items: PlanItem[]
  createdAt: string
  city: string
  weatherTimestamp: string | null
  riskLevel: string
}

const isCloudUuid = (id: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)

function PlanPage({ weather }: { weather: WeatherData | null }) {
  const { user: cloudUser, cloudSyncEnabled, cloudDataReady, syncNow } = useSupabaseSync()
  const [saved, setSaved] = useState<SavedPlan | null>(() => {
    const plan = loadJson<SavedPlan | null>(KEYS.plan, null)
    return plan ? { ...plan, items: plan.items.map(item => isCloudUuid(item.id) ? item : { ...item, id: crypto.randomUUID() }) } : null
  })
  const [activity, setActivity] = useState(() => saved?.activity ?? 'Preparing for a winter storm')
  const [items, setItems] = useState<PlanItem[]>(() => saved?.items ?? [])

  useEffect(() => {
    const receive = (event: Event) => {
      const remote = (event as CustomEvent<SavedPlan | null>).detail
      setSaved(current => JSON.stringify(current) === JSON.stringify(remote) ? current : remote)
      setActivity(current => current === (remote?.activity ?? 'Preparing for a winter storm') ? current : remote?.activity ?? 'Preparing for a winter storm')
      setItems(current => JSON.stringify(current) === JSON.stringify(remote?.items ?? []) ? current : remote?.items ?? [])
    }
    window.addEventListener('frostguard:plan-sync', receive)
    return () => window.removeEventListener('frostguard:plan-sync', receive)
  }, [])

  useEffect(() => {
    if (!saved) return
    const updated = { ...saved, activity, items }
    saveJson(KEYS.plan, updated)
    if (cloudUser && cloudSyncEnabled && cloudDataReady) void syncNow()
  }, [activity, items, saved, cloudUser, cloudSyncEnabled, cloudDataReady, syncNow])

  const generate = () => {
    const risk = assessWinterRisk(weather ?? {})
    const base: PlanItem[] = [
      { id: 'alerts', title: 'Check official local information', detail: 'Review weather alerts and local authority guidance before making decisions.', done: false },
      { id: 'phone', title: 'Charge communication devices', detail: 'Keep phones and essential batteries charged.', done: false },
      { id: 'supplies', title: 'Prepare emergency supplies', detail: 'Include water, shelf-stable food, medication, warm clothing, and a flashlight.', done: false },
    ]
    const byActivity: Record<string, PlanItem[]> = {
      'Staying at home': [{ id: 'home-heat', title: 'Confirm safe heating and pipes', detail: 'Review heating safety and insulate exposed pipes where appropriate.', done: false }, { id: 'alarms', title: 'Test smoke and CO alarms', detail: 'Use manufacturer guidance and replace batteries when needed.', done: false }],
      'Walking outdoors': [{ id: 'layers', title: 'Plan warm, visible clothing', detail: 'Use layers, waterproof footwear, and reduce avoidable exposure.', done: false }, { id: 'route', title: 'Share your route and return time', detail: 'Tell a trusted person before extended outdoor activity.', done: false }],
      'Traveling by car': [{ id: 'vehicle', title: 'Prepare a winter vehicle kit', detail: 'Include blankets, water, food, traction aids, and a charged phone.', done: false }, { id: 'roads', title: 'Check official road conditions', detail: 'Do not assume a route is safe from ice or flooding.', done: false }],
      'Preparing for a winter storm': [{ id: 'kit', title: 'Refresh the emergency kit', detail: 'Check food, water, medication, and essential supplies.', done: false }, { id: 'backup', title: 'Plan for power interruptions', detail: 'Use safe backup power and never operate combustion engines indoors.', done: false }],
      'Helping family members prepare': [{ id: 'check-ins', title: 'Create a regular check-in plan', detail: 'Agree on a support schedule and safe communication method.', done: false }, { id: 'needs', title: 'Confirm individual essential needs', detail: 'Review medication, mobility, heating, and food requirements without making assumptions.', done: false }],
    }
    const weatherItem: PlanItem = {
      id: 'weather-factor',
      title: `Address current ${risk.level.toLowerCase()} risk factors`,
      detail: risk.factors.join('. ') + '. These are educational indicators, not official warnings.',
      done: false,
    }
    setItems([...base, ...(byActivity[activity] ?? []), weatherItem].map(item => ({ ...item, id: crypto.randomUUID() })))
  }

  const save = () => {
    const risk = assessWinterRisk(weather ?? {})
    const plan: SavedPlan = {
      activity,
      items,
      createdAt: new Date().toISOString(),
      city: weather?.city.name ?? 'Location unavailable',
      weatherTimestamp: weather?.fetchedAt ? new Date(weather.fetchedAt).toISOString() : null,
      riskLevel: risk.level,
    }
    setSaved(plan)
    saveJson(KEYS.plan, plan)
  }
  const deletePlan = () => {
    if (!saved || !confirm('Delete this preparedness plan from this device and, when Cloud Sync is enabled, your private account?')) return
    if (saved.cloudId) saveJson(KEYS.planDeletes, [...new Set([...loadJson<string[]>(KEYS.planDeletes, []), saved.cloudId])])
    saveJson(KEYS.plan, null)
    setSaved(null)
    setItems([])
    if (cloudUser && cloudSyncEnabled && cloudDataReady) void syncNow()
  }
  const exportPlan = () => {
    const risk = assessWinterRisk(weather ?? {})
    const text = `FrostGuard Winter Preparedness Plan\nGenerated: ${new Date().toLocaleString()}\nCity: ${weather?.city.name ?? 'Location unavailable'}\nWeather timestamp: ${weather?.fetchedAt ? new Date(weather.fetchedAt).toLocaleString() : 'Unavailable'}\nActivity: ${activity}\nEducational risk: ${risk.level}\nWeather factors: ${risk.factors.join('; ')}\n\n${items.map(item => `${item.done ? '[x]' : '[ ]'} ${item.title} — ${item.detail}`).join('\n')}\n\nEducational guidance only. Completing this plan does not guarantee safety.`
    const url = URL.createObjectURL(new Blob([text], { type: 'text/plain' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'frostguard-winter-preparedness-plan.txt'
    link.click()
    URL.revokeObjectURL(url)
  }
  const progress = items.length ? Math.round(items.filter(item => item.done).length / items.length * 100) : 0
  return (
    <div className="plan-page">
      <div className="page-heading"><div><p className="eyebrow">PERSONALIZED PREPARATION</p><h1>Winter Preparedness Plan</h1></div>{items.length > 0 && <button className="secondary-btn" onClick={() => window.print()}>Print / save PDF</button>}</div>
      <div className="plan-layout">
        <article className="card plan-builder">
          <div className="card-head"><div><span>BUILD YOUR PLAN</span><h3>Choose an activity</h3></div><ClipboardList /></div>
          <label>What are you preparing for?<select value={activity} onChange={e => setActivity(e.target.value)}>{Object.keys({
            'Staying at home': 1, 'Walking outdoors': 1, 'Traveling by car': 1, 'Preparing for a winter storm': 1, 'Helping family members prepare': 1,
          }).map(option => <option key={option}>{option}</option>)}</select></label>
          <button className="primary-btn w-full" onClick={generate}>Generate practical plan</button>
          <p className="small-note">Rules-based guidance. Completion does not guarantee safety.</p>
        </article>
        <article className="card plan-output">
          <div className="card-head"><div><span>YOUR PLAN</span><h3>{activity}</h3></div><span className="progress-number">{progress}%</span></div>
          {items.length === 0 ? <div className="chat-empty"><ClipboardList /><h3>No plan generated yet</h3><p>Choose an activity and generate an educational checklist.</p></div> : <>
            <div className="plan-meta"><div><span>Location</span><b>{weather?.city.name ?? 'Location unavailable'}</b></div><div><span>Weather updated</span><b>{weather?.fetchedAt ? new Date(weather.fetchedAt).toLocaleString() : 'Unavailable'}</b></div><div><span>Educational risk</span><b>{assessWinterRisk(weather ?? {}).level}</b></div></div>
            <div className="progress"><span style={{ width: `${progress}%` }} /></div>
            {items.map(item => <label className={`plan-item ${item.done ? 'done' : ''}`} key={item.id}><input type="checkbox" checked={item.done} onChange={e => setItems(current => current.map(entry => entry.id === item.id ? { ...entry, done: e.target.checked } : entry))} /><span><b>{item.title}</b><small>{item.detail}</small></span></label>)}
            <div className="plan-actions"><button className="secondary-btn" onClick={save}>Save plan</button><button className="secondary-btn" onClick={exportPlan}>Export plan</button>{saved && <button className="danger-outline" onClick={deletePlan}>Delete plan</button>}</div>
            {saved && <p className="small-note">Last saved locally: {new Date(saved.createdAt).toLocaleString()}</p>}
          </>}
        </article>
      </div>
    </div>
  )
}

const checklistSeed = [['Home preparedness', 'Prepare warm clothing']]
type ChecklistItem = { id: string; category: string; title: string; done: boolean; custom?: boolean }
function ChecklistPage() {
  const [items, setItems] = useState<ChecklistItem[]>(() => {
    const saved = loadJson<ChecklistItem[] | null>(KEYS.checklist, null)
    return saved
      ? saved.map(item => isCloudUuid(item.id) ? item : { ...item, id: crypto.randomUUID() })
      : checklistSeed.map(([category, title]) => ({ id: crypto.randomUUID(), category, title, done: false }))
  })
  const { user: cloudUser, cloudSyncEnabled, cloudDataReady, syncChecklist } = useSupabaseSync()
  const [filter, setFilter] = useState<'all' | 'completed' | 'incomplete'>('all')
  const [category, setCategory] = useState('All')
  const [search, setSearch] = useState('')
  const [custom, setCustom] = useState('')
  useEffect(() => saveJson(KEYS.checklist, items), [items])
  useEffect(() => {
    if (cloudUser && cloudSyncEnabled && cloudDataReady) void syncChecklist(items)
  }, [items, cloudUser, cloudSyncEnabled, cloudDataReady, syncChecklist])
  useEffect(() => {
    const receive = (event: Event) => {
      const checklist = (event as CustomEvent<ChecklistItem[]>).detail
      if (!Array.isArray(checklist)) return
      const next = [...checklist].sort((a, b) => a.id.localeCompare(b.id))
      setItems(current => {
        const currentStable = [...current].sort((a, b) => a.id.localeCompare(b.id))
        const same = currentStable.length === next.length && currentStable.every((item, index) =>
          item.id === next[index].id
          && item.title === next[index].title
          && item.category === next[index].category
          && item.done === next[index].done
          && Boolean(item.custom) === Boolean(next[index].custom),
        )
        return same ? current : next
      })
    }
    window.addEventListener('frostguard:checklist-sync', receive)
    return () => window.removeEventListener('frostguard:checklist-sync', receive)
  }, [])
  const shown = items.filter(i =>
    (filter === 'all' || (filter === 'completed' ? i.done : !i.done)) &&
    (category === 'All' || i.category === category) &&
    i.title.toLowerCase().includes(search.toLowerCase())
  )
  const progress = items.length ? Math.round(items.filter(i => i.done).length / items.length * 100) : 0
  const categories = [...new Set(items.map(i => i.category))]
  const add = () => { if (!custom.trim()) return; setItems(v => [...v, { id: crypto.randomUUID(), category: 'Emergency supplies', title: custom.trim(), done: false, custom: true }]); setCustom('') }
  const removeItem = (item: ChecklistItem) => {
    saveJson(KEYS.checklistDeletes, [...new Set([...loadJson<string[]>(KEYS.checklistDeletes, []), item.id])])
    setItems(current => current.filter(entry => entry.id !== item.id))
  }
  return <div><div className="page-heading"><div><p className="eyebrow">PREPAREDNESS</p><h1>Winter safety checklist</h1></div><button className="danger-outline" onClick={() => { if (confirm('Reset all checklist items?')) setItems(v => v.map(i => ({ ...i, done: false }))) }}>Reset</button></div>
    <div className="checklist-layout"><article className="card checklist-main"><div className="checklist-toolbar"><div className="segmented">{(['all', 'incomplete', 'completed'] as const).map(f => <button className={filter === f ? 'active' : ''} onClick={() => setFilter(f)} key={f}>{f}</button>)}</div><div className="checklist-filters"><input aria-label="Search checklist" value={search} onChange={e => setSearch(e.target.value)} placeholder="Search tasks" /><select aria-label="Filter by category" value={category} onChange={e => setCategory(e.target.value)}><option>All</option>{categories.map(c => <option key={c}>{c}</option>)}</select></div><div className="add-item"><input value={custom} onChange={e => setCustom(e.target.value)} placeholder="Add a custom task" onKeyDown={e => e.key === 'Enter' && add()} /><button onClick={add}>Add</button></div></div>
      <div className="progress"><span style={{ width: `${progress}%` }} /></div><p className="progress-label">{progress}% complete · {items.filter(i => i.done).length} of {items.length} tasks</p>
      {shown.length === 0
        ? <div className="checklist-empty"><Check /><h3>No matching tasks</h3><p>Change the filters or add a custom item.</p></div>
        : shown.map(item => <div className={`check-row ${item.done ? 'done' : ''}`} key={item.id}><button aria-label={`${item.done ? 'Uncomplete' : 'Complete'} ${item.title}`} onClick={() => setItems(v => v.map(i => i.id === item.id ? { ...i, done: !i.done } : i))}><span>{item.done && <Check />}</span></button><div><b>{item.title}</b><small>{item.category}</small></div><button className="text-link" aria-label={`Edit ${item.title}`} onClick={() => { const next = window.prompt('Edit checklist item', item.title)?.trim(); if (next) setItems(current => current.map(entry => entry.id === item.id ? { ...entry, title: next } : entry)) }}>Edit</button><button className="icon-btn delete" aria-label={`Delete ${item.title}`} onClick={() => removeItem(item)}><X /></button></div>)}
    </article><aside><article className="card"><div className="card-head"><div><span>CATEGORY PROGRESS</span><h3>Your coverage</h3></div></div>{categories.map(c => { const group = items.filter(i => i.category === c); const pct = Math.round(group.filter(i => i.done).length / group.length * 100); return <div className="category-stat" key={c}><div><b>{c}</b><span>{pct}%</span></div><div className="progress"><span style={{ width: `${pct}%` }} /></div></div> })}</article><article className="card recommendation"><Shield /><div><b>Next best action</b><p>{items.find(i => !i.done)?.title ?? 'All essential tasks completed.'}</p></div></article></aside></div>
  </div>
}

function AssistantPage() {
  const [messages, setMessages] = useState<ChatMessage[]>(() => loadJson<ChatMessage[]>(KEYS.chat, []))
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [allowOptionalAi, setAllowOptionalAi] = useState(false)
  const [localModelReady, setLocalModelReady] = useState(isLocalAssistantReady)
  const [useLocalModel, setUseLocalModel] = useState(false)
  const [localModelProgress, setLocalModelProgress] = useState(0)
  const [localModelProgressText, setLocalModelProgressText] = useState('')
  const [localModelError, setLocalModelError] = useState('')
  const [localModelConsentOpen, setLocalModelConsentOpen] = useState(false)
  const [status, setStatus] = useState<'Live Gemini' | 'Offline Safety Guide' | 'Service unavailable' | 'AI not configured' | 'AI disabled' | 'Loading local model' | 'Local model ready' | 'Local model unavailable'>('Offline Safety Guide')
  const { weather } = useLocationContext()
  const webGpuSupported = typeof Worker !== 'undefined' && typeof navigator !== 'undefined' && 'gpu' in navigator
  const prompts = ['What is the weather in London?', 'Will it snow tomorrow?', 'What is my current winter risk?', 'How should I prepare for freezing weather?']
  useEffect(() => saveJson(KEYS.chat, messages), [messages])
  const loadLocalModel = async () => {
    setLocalModelConsentOpen(false)
    setLocalModelError('')
    setLocalModelProgress(0)
    setLocalModelProgressText('Preparing browser-based model…')
    setStatus('Loading local model')
    try {
      await initializeLocalAssistant((progress, text) => {
        setLocalModelProgress(Math.max(0, Math.min(1, progress)))
        setLocalModelProgressText(text)
      })
      setLocalModelReady(true)
      setUseLocalModel(true)
      setStatus('Local model ready')
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Local model initialization failed.'
      setLocalModelError(message)
      setStatus('Local model unavailable')
    }
  }
  useEffect(() => {
    if (!allowOptionalAi) {
      if (!localModelReady || !useLocalModel) setStatus('Offline Safety Guide')
      return
    }
    let active = true
    getAssistantStatus().then(mode => {
      if (!active) return
      setStatus(mode === 'live'
        ? 'Live Gemini'
        : mode === 'not-configured'
          ? 'AI not configured'
          : mode === 'disabled'
            ? 'AI disabled'
            : mode === 'unavailable'
              ? 'Service unavailable'
              : 'Offline Safety Guide')
    })
    return () => { active = false }
  }, [allowOptionalAi, localModelReady, useLocalModel])
  const send = async (text = input) => {
    const clean = text.trim()
    if (!clean || loading) return
    const next = [...messages, { role: 'user' as const, content: clean }]
    setMessages(next)
    setInput('')
    setLoading(true)
    try {
      const currentWeatherAnswer = await answerWeatherQuestion(clean, weather)
      const predefinedGuideAnswer = currentWeatherAnswer ? null : predefinedSafetyAnswer(clean)
      let response: { content: string; mode: 'weather' | 'offline' | 'local' | 'live' | 'not-configured' | 'disabled' | 'unavailable' } = currentWeatherAnswer
        ? { content: currentWeatherAnswer, mode: 'weather' as const }
        : predefinedGuideAnswer
          ? { content: `Predefined Safety Guide (not generative AI):\n\n${predefinedGuideAnswer}`, mode: 'offline' as const }
          : { content: '', mode: 'offline' as const }
      if (!currentWeatherAnswer && !predefinedGuideAnswer && useLocalModel && localModelReady) {
        try {
          response = { content: await askLocalAssistant(next), mode: 'local' }
        } catch (error) {
          const reason = error instanceof Error ? error.message : 'The local model could not respond.'
          setLocalModelError(reason)
          setStatus('Local model unavailable')
          response = { content: `The local model could not respond; predefined Safety Guide guidance is shown instead.\n\n${offlineAnswer(clean)}`, mode: 'offline' }
        }
      } else if (!currentWeatherAnswer && !predefinedGuideAnswer && allowOptionalAi && status === 'Live Gemini') {
        const result = await askAssistant(next)
        response = { content: result.content, mode: result.mode }
      } else if (!currentWeatherAnswer && !predefinedGuideAnswer) {
        response = { content: offlineAnswer(clean), mode: 'offline' }
      }
      setMessages([...next, { role: 'assistant', content: response.content }])
      if (response.mode === 'local') setStatus('Local model ready')
      else if (response.mode === 'live') setStatus('Live Gemini')
      else if (response.mode === 'not-configured') setStatus('AI not configured')
      else if (response.mode === 'disabled') setStatus('AI disabled')
      else if (response.mode === 'unavailable') setStatus('Service unavailable')
      else if (!useLocalModel || currentWeatherAnswer || predefinedGuideAnswer) setStatus('Offline Safety Guide')
    } catch (error) {
      setMessages([...next, { role: 'assistant', content: error instanceof Error ? `I couldn't answer that right now: ${error.message}` : 'I could not answer that right now.' }])
      setStatus('Service unavailable')
    } finally {
      setLoading(false)
    }
  }
  const retry = () => { if (messages.length) send(messages[messages.length - 2]?.role === 'user' ? messages[messages.length - 2].content : '') }
  const copyLast = async () => { const last = [...messages].reverse().find(message => message.role === 'assistant'); if (last) await navigator.clipboard?.writeText(last.content) }
  const clearConversation = () => { setMessages([]); setStatus('Offline Safety Guide'); saveJson(KEYS.chat, []) }
  const visibleStatus = useLocalModel
    ? status === 'Local model unavailable' ? 'Local model unavailable — predefined guide shown' : status === 'Loading local model' ? 'Loading local model in this browser' : 'Local WebLLM model enabled'
    : status === 'Live Gemini' ? 'Optional Gemini enabled'
      : status === 'Service unavailable' ? 'Optional service unavailable — predefined fallback shown'
        : status === 'AI not configured' ? 'Optional Gemini not configured — predefined guide'
          : status === 'AI disabled' ? 'Optional Gemini disabled — predefined guide'
            : 'Offline Safety Guide — predefined guidance'
  return <div><div className="page-heading"><div><p className="eyebrow">GENERAL EDUCATIONAL GUIDANCE</p><h1>Safety assistant</h1></div><span className={`ai-status ${status === 'Live Gemini' || status === 'Local model ready' ? 'live' : status === 'Service unavailable' || status === 'AI disabled' || status === 'AI not configured' || status === 'Local model unavailable' ? 'unavailable' : ''}`}>{visibleStatus}</span></div>
    <div className="chat-layout"><aside className="card prompt-panel"><div className="assistant-identity"><div>FG</div><span><b>FrostGuard Guide</b><small>{useLocalModel ? 'Optional generative model running locally' : 'Predefined rules-based safety guidance'}</small></span></div>
      <section className="local-ai-panel">
        <h3>Optional local AI</h3>
        <p><code>{LOCAL_MODEL_ID}</code> runs in your browser with WebGPU. This Apache-2.0 licensed model is optional. Your prompts stay in this browser when local mode is selected.</p>
        {!localModelReady && <button className="secondary-btn" disabled={!webGpuSupported || status === 'Loading local model'} onClick={() => setLocalModelConsentOpen(true)}>{status === 'Loading local model' ? 'Loading model…' : 'Set up local AI'}</button>}
        {!webGpuSupported && <p className="small-note" role="status">WebGPU is not available in this browser. The predefined Safety Guide remains available.</p>}
        {localModelReady && <label className="checkbox"><input type="checkbox" checked={useLocalModel} onChange={event => setUseLocalModel(event.target.checked)} /><span>Use local generative model for general questions</span></label>}
        {status === 'Loading local model' && <div className="local-model-progress" role="status"><progress max="1" value={localModelProgress} /><span>{Math.round(localModelProgress * 100)}% · {localModelProgressText || 'Initializing model…'}</span></div>}
        {localModelError && <p className="local-model-error" role="alert">{localModelError}</p>}
      </section>
      <label className="checkbox optional-ai"><input type="checkbox" checked={allowOptionalAi} onChange={event => setAllowOptionalAi(event.target.checked)} /><span>Allow optional Gemini for general questions. Weather questions always use Open-Meteo data in this app.</span></label><h3>Suggested questions</h3>{prompts.map(p => <button key={p} onClick={() => send(p)}>{p}<ChevronRight /></button>)}<div className="assistant-sources"><h3>Educational sources</h3><a href="https://www.ready.gov/winter-weather" target="_blank" rel="noreferrer">Ready.gov winter weather</a><a href="https://www.weather.gov/safety/winter" target="_blank" rel="noreferrer">NWS winter safety</a></div></aside>
      <article className="card chat-card"><div className="chat-toolbar"><button className="text-link" onClick={copyLast}>Copy response</button><button className="text-link" onClick={retry} disabled={loading}>Retry</button><button className="text-link" onClick={clearConversation}>Clear conversation</button></div><div className="chat-messages">{messages.length === 0 && <div className="chat-empty"><MessageCircle /><h3>How can I help you prepare?</h3><p>Ask about winter storms, emergency kits, home safety, travel, or supporting family.</p></div>}{messages.map((m, i) => <div key={`${m.role}-${i}`} className={`message ${m.role}`}>{m.role === 'assistant' && <div className="bot-avatar">AI</div>}<p>{m.content}</p></div>)}{loading && <div className="message assistant"><div className="bot-avatar">AI</div><div className="typing"><span /><span /><span /></div></div>}</div><form className="chat-input" onSubmit={e => { e.preventDefault(); send() }}><input aria-label="Safety question" value={input} onChange={e => setInput(e.target.value)} placeholder="Ask a winter safety question…" disabled={loading} /><button type="submit" aria-label="Send"><ChevronRight /></button></form></article></div>
    {localModelConsentOpen && <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="local-model-consent-title"><div className="modal"><h2 id="local-model-consent-title">Download optional local model?</h2><p>This downloads the Qwen2.5 0.5B model and WebLLM runtime files from their public model host to this browser. The initial download may be several hundred megabytes and requires compatible WebGPU hardware and storage. No model download or local inference starts until you confirm.</p><p className="small-note">The model is Apache-2.0 licensed. Local generation may be inaccurate; verify safety decisions with official sources. Weather questions use live Open-Meteo forecast data instead.</p><div className="modal-actions"><button className="secondary-btn" onClick={() => setLocalModelConsentOpen(false)}>Cancel</button><button className="primary-btn" onClick={() => void loadLocalModel()}>I consent — download model</button></div></div></div>}
  </div>
}

type SosRecord = { id: string; type: string; created: string }
function SOSPage({ weather }: { weather: WeatherData | null }) {
  const { user: cloudUser, cloudSyncEnabled, cloudDataReady, syncNow } = useSupabaseSync()
  const [open, setOpen] = useState(false)
  const [type, setType] = useState('Severe winter conditions')
  const [includeLocation, setIncludeLocation] = useState(false)
  const [result, setResult] = useState<SosRecord | null>(null)
  const [history, setHistory] = useState<SosRecord[]>(() => loadJson<SosRecord[]>(KEYS.sos, []))
  useEffect(() => {
    saveJson(KEYS.sos, history)
    if (cloudUser && cloudSyncEnabled && cloudDataReady) void syncNow()
  }, [history, cloudUser, cloudSyncEnabled, cloudDataReady, syncNow])
  useEffect(() => {
    const receive = (event: Event) => {
      const remote = (event as CustomEvent<SosRecord[]>).detail
      setHistory(current => JSON.stringify(current) === JSON.stringify(remote) ? current : remote)
    }
    window.addEventListener('frostguard:sos-sync', receive)
    return () => window.removeEventListener('frostguard:sos-sync', receive)
  }, [])
  useEffect(() => {
    const close = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpen(false) }
    window.addEventListener('keydown', close)
    return () => window.removeEventListener('keydown', close)
  }, [])
  const complete = () => { const record = { id: crypto.randomUUID(), type, created: new Date().toISOString() }; setHistory(v => [record, ...v]); setResult(record); setOpen(false) }
  return (
    <div className="sos-page">
      <div className="page-heading"><div><p className="eyebrow">SIMULATION ONLY</p><h1>Emergency SOS demo</h1></div><span className="sos-label">SOS SIMULATION — NOT CONNECTED TO EMERGENCY SERVICES</span></div>
      <div className="sos-layout">
        <article className="sos-card"><button className="sos-button" onClick={() => setOpen(true)}><AlertTriangle /><b>SIMULATE SOS</b><span>Demonstration only</span></button><p>No calls, messages, or location data are sent automatically.</p></article>
        <aside>
          {result && <article className="card simulation-result"><Check /><div><h3>Simulation completed.</h3><p>No emergency services or contacts were notified.</p><small>{result.type}</small></div></article>}
          <article className="card"><div className="card-head"><div><span>REAL EMERGENCY</span><h3>Contact local authorities</h3></div></div><p>Use the official emergency number for your country or region.</p></article>
          <article className="card">
            <div className="card-head">
              <div><span>SIMULATION HISTORY</span><h3>Local only</h3></div>
              {history.length > 0 && <button className="text-link" onClick={() => setHistory([])}>Clear</button>}
            </div>
            {history.length === 0
              ? <p>No simulations yet.</p>
              : history.map(record => (
                <div className="history-row" key={record.id}>
                  <b>{record.type}</b>
                  <span>{new Date(record.created).toLocaleString()}</span>
                </div>
              ))}
          </article>
        </aside>
      </div>
      {open && <div className="modal-backdrop" role="dialog" aria-modal="true"><div className="modal"><h2>Confirm SOS simulation</h2><p>This will only generate a local demonstration report.</p><label>Emergency type<select value={type} onChange={e => setType(e.target.value)}><option>Severe winter conditions</option><option>Vehicle trouble</option><option>Power outage</option></select></label><label className="checkbox"><input type="checkbox" checked={includeLocation} onChange={e => setIncludeLocation(e.target.checked)} disabled={!weather} /><span>Include selected city as a preview</span></label>{includeLocation && weather && <div className="location-preview">{weather.city.latitude.toFixed(3)}, {weather.city.longitude.toFixed(3)} · consent given</div>}<div className="modal-actions"><button className="secondary-btn" onClick={() => setOpen(false)}>Cancel</button><button className="danger-btn" onClick={complete}>Generate simulation</button></div></div></div>}
    </div>
  )
}

type Incident = { id: string; category: string; location: string; status: string; created: string }
function CommunityPage() {
  const { user: cloudUser, cloudSyncEnabled, cloudDataReady, syncNow } = useSupabaseSync()
  const [incidents, setIncidents] = useState<Incident[]>(() => {
    const saved = loadJson<Incident[] | null>(KEYS.incidents, null)
    const initial = saved ?? [
      { id: crypto.randomUUID(), category: 'Power outage', location: 'Fictional North District', status: 'Simulated', created: new Date(Date.now() - 86400000).toISOString() },
      { id: crypto.randomUUID(), category: 'Road hazard', location: 'Fictional Central Route', status: 'Monitoring', created: new Date(Date.now() - 172800000).toISOString() },
    ]
    return initial.map(item => isCloudUuid(item.id) ? item : { ...item, id: crypto.randomUUID() })
  })
  const [category, setCategory] = useState('All')
  const [location, setLocation] = useState('')
  const [search, setSearch] = useState('')
  useEffect(() => {
    saveJson(KEYS.incidents, incidents)
    if (cloudUser && cloudSyncEnabled && cloudDataReady) void syncNow()
  }, [incidents, cloudUser, cloudSyncEnabled, cloudDataReady, syncNow])
  useEffect(() => {
    const receive = (event: Event) => {
      const remote = (event as CustomEvent<Incident[]>).detail
      setIncidents(current => JSON.stringify(current) === JSON.stringify(remote) ? current : remote)
    }
    window.addEventListener('frostguard:incidents-sync', receive)
    return () => window.removeEventListener('frostguard:incidents-sync', receive)
  }, [])
  const report = () => { if (!location.trim()) return; setIncidents(v => [{ id: crypto.randomUUID(), category, location: location.trim(), status: 'Simulated', created: new Date().toISOString() }, ...v]); setLocation('') }
  const filtered = incidents.filter(i =>
    (category === 'All' || i.category === category) &&
    `${i.category} ${i.location}`.toLowerCase().includes(search.toLowerCase())
  )
  return <div><div className="page-heading"><div><p className="eyebrow">HACKATHON PROTOTYPE</p><h1>Community Emergency Center</h1></div><span className="demo-badge">SIMULATED DATA</span></div><p className="prototype-notice">This is a local demonstration. Fictional reports are not published to real emergency organizations.</p><div className="community-layout"><article className="card report-card"><div className="card-head"><div><span>DEMO REPORT</span><h3>Add fictional incident</h3></div></div><label>Category<select value={category === 'All' ? 'Power outage' : category} onChange={e => setCategory(e.target.value)}><option>Power outage</option><option>Road hazard</option><option>Extreme cold</option><option>Medical support need</option></select></label><label>Fictional location<input value={location} onChange={e => setLocation(e.target.value)} placeholder="Example: Fictional North District" /></label><button className="primary-btn" onClick={report}>Add simulated report</button></article>
    <article className="card incident-card"><div className="card-head"><div><span>COMMUNITY OVERVIEW</span><h3>Local simulated incidents</h3></div><div className="incident-controls"><input aria-label="Search demo incidents" value={search} onChange={e => setSearch(e.target.value)} placeholder="Search demos" /><select value={category} onChange={e => setCategory(e.target.value)}><option>All</option><option>Power outage</option><option>Road hazard</option><option>Extreme cold</option><option>Medical support need</option></select></div></div>
      {filtered.length === 0 ? <div className="checklist-empty"><Info /><h3>No matching demo incidents</h3><p>Change filters or add a fictional report.</p></div> : filtered.map(i => (
        <div className="incident-row" key={i.id}>
          <span className="demo-tag">DEMO</span><div><b>{i.category}</b><p>{i.location}</p></div>
          <select aria-label={`Status for ${i.location}`} value={i.status} onChange={e => setIncidents(current => current.map(item => item.id === i.id ? { ...item, status: e.target.value } : item))}>
            <option>Simulated</option><option>Monitoring</option><option>Resolved</option><option>Closed</option>
          </select>
          <button className="icon-btn" aria-label={`Delete demo incident ${i.location}`} onClick={() => setIncidents(current => current.filter(item => item.id !== i.id))}><X /></button>
        </div>
      ))}
      {incidents.length > 0 && <button className="danger-outline incident-clear" onClick={() => { if (confirm('Clear all local demo incidents?')) setIncidents([]) }}>Clear simulation history</button>}
    </article></div></div>
}

const resources = [
  { category: 'Winter storms', title: 'Winter Storms and Extreme Cold', text: 'Prepare supplies, monitor official forecasts, and understand warning types.', link: 'https://www.ready.gov/winter-weather' },
  { category: 'Freezing temperatures', title: 'Preventing Cold-Related Injury', text: 'Review exposure risks, safe heating, pipes, and vulnerable household members.', link: 'https://www.cdc.gov/disasters/winter/index.html' },
  { category: 'Power outages', title: 'Power Outage Safety', text: 'Use safe lighting and heating alternatives and protect essential medications.', link: 'https://www.ready.gov/power-outages' },
  { category: 'Winter travel', title: 'Winter Weather Travel', text: 'Check official road conditions and carry an emergency kit for extended delays.', link: 'https://weather.gov/safety/winter' },
  { category: 'Emergency preparedness', title: 'Build an Emergency Kit', text: 'Plan for water, food, communication, medication, documents, and warm clothing.', link: 'https://www.ready.gov/kit' },
  { category: 'Helping vulnerable people', title: 'Supporting Neighbors', text: 'Create check-in plans and confirm individual needs before severe conditions.', link: 'https://www.redcross.org/get-help/how-to-prepare-for-emergencies/types-of-emergencies/winter-storm.html' },
]
function ResourcesPage() {
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('All')
  const filtered = resources.filter(r => (category === 'All' || r.category === category) && (`${r.title} ${r.text} ${r.category}`.toLowerCase().includes(query.toLowerCase())))
  return <div><div className="page-heading"><div><p className="eyebrow">OFFICIAL GUIDANCE LIBRARY</p><h1>Safety resources</h1></div></div><div className="resource-toolbar"><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search safety resources" /><select value={category} onChange={e => setCategory(e.target.value)}><option>All</option>{resources.map(r => r.category).filter((v, i, a) => a.indexOf(v) === i).map(c => <option key={c}>{c}</option>)}</select></div><div className="resource-grid">{filtered.map(r => <article className="card" key={r.title}><span className="resource-category">{r.category}</span><h3>{r.title}</h3><p>{r.text}</p><a href={r.link} target="_blank" rel="noreferrer">View official source <ChevronRight /></a></article>)}</div></div>
}

function SettingsPage({ prefs, setPrefs }: { prefs: Prefs; setPrefs: Dispatch<SetStateAction<Prefs>> }) {
  const cloud = useSupabaseSync()
  const [notificationPermission, setNotificationPermission] = useState<NotificationPermission>(() =>
    'Notification' in window ? Notification.permission : 'denied',
  )
  const [email, setEmail] = useState('')
  const [profileDraft, setProfileDraft] = useState(cloud.profileName)
  const [password, setPassword] = useState('')
  const [recoveryPassword, setRecoveryPassword] = useState('')
  const [authMessage, setAuthMessage] = useState('')
  const [authMode, setAuthMode] = useState<'link' | 'signin' | 'signup' | 'reset' | 'recovery'>(() =>
    new URLSearchParams(window.location.search).has('recovery') ? 'recovery' : 'link',
  )
  const [authBusy, setAuthBusy] = useState(false)
  useEffect(() => setProfileDraft(cloud.profileName), [cloud.profileName])
  const saveProfile = async () => {
    setAuthBusy(true)
    setAuthMessage('')
    const error = await cloud.updateProfile(profileDraft)
    setAuthMessage(error ?? (cloud.cloudSyncEnabled ? 'Profile synchronized to Supabase.' : 'Profile saved locally. Enable Cloud Sync to upload it.'))
    setAuthBusy(false)
  }
  const authenticate = async () => {
    setAuthBusy(true)
    setAuthMessage('')
    try {
      const error = authMode === 'signup'
        ? await cloud.signUp(email.trim(), password)
        : authMode === 'signin'
          ? await cloud.signInWithPassword(email.trim(), password)
          : authMode === 'reset'
            ? await cloud.requestPasswordReset(email.trim())
            : await cloud.signIn(email.trim())
      setAuthMessage(error ?? (
        authMode === 'signup' ? 'Account request received. Check your email to verify the address if verification is enabled.'
          : authMode === 'reset' ? 'If that account exists, a password recovery link has been sent.'
            : 'Check your email for a secure sign-in link.'
      ))
    } catch (error) {
      setAuthMessage(error instanceof Error ? error.message : 'Authentication request failed.')
    } finally {
      setAuthBusy(false)
    }
  }
  const saveNewPassword = async () => {
    setAuthBusy(true)
    setAuthMessage('')
    try {
      const error = await cloud.updatePassword(recoveryPassword)
      setAuthMessage(error ?? 'Password updated.')
      if (!error) {
        setRecoveryPassword('')
        setAuthMode('signin')
        window.history.replaceState({}, '', `${window.location.pathname}${window.location.hash}`)
      }
    } catch (error) {
      setAuthMessage(error instanceof Error ? error.message : 'Password update failed.')
    } finally {
      setAuthBusy(false)
    }
  }
  const requestNotifications = async () => {
    if (!('Notification' in window)) return
    const permission = await Notification.requestPermission()
    setNotificationPermission(permission)
  }
  const clear = () => { if (confirm('Clear locally stored FrostGuard data for this guest/account? Cloud records are not deleted.')) { const theme = prefs.theme; cloud.updateCloudSyncConsent(false); clearCurrentStorageScope(); setPrefs({ ...defaultPrefs, theme }); window.location.href = '/app' } }
  const cloudStatusLabel = cloud.user && !cloud.cloudSyncEnabled ? 'Cloud Sync off'
    : cloud.status === 'local' ? 'Guest Mode'
      : cloud.status === 'connecting' ? 'Connecting'
        : cloud.status === 'live' ? 'Connected · Live Sync'
          : cloud.status === 'syncing' ? 'Syncing'
            : cloud.status === 'offline' ? 'Offline'
              : 'Synchronization Failed'
  return <div><div className="page-heading"><div><p className="eyebrow">PREFERENCES</p><h1>Settings</h1></div></div><div className="settings-grid"><article className="card"><h3>Appearance</h3><label>Theme</label><div className="theme-options">{(['light', 'dark', 'system'] as Theme[]).map(t => <button className={prefs.theme === t ? 'active' : ''} onClick={() => setPrefs(p => ({ ...p, theme: t }))} key={t}>{t === 'light' ? <Sun /> : t === 'dark' ? <Moon /> : <Info />}<span>{t}</span></button>)}</div><label className="checkbox"><input type="checkbox" checked={prefs.reduced} onChange={e => setPrefs(p => ({ ...p, reduced: e.target.checked }))} /><span>Reduce in-app animations</span></label></article>
    <article className="card"><h3>Units & location</h3><label>Temperature unit</label><div className="segmented"><button className={prefs.unit === 'celsius' ? 'active' : ''} onClick={() => setPrefs(p => ({ ...p, unit: 'celsius' }))}>Celsius</button><button className={prefs.unit === 'fahrenheit' ? 'active' : ''} onClick={() => setPrefs(p => ({ ...p, unit: 'fahrenheit' }))}>Fahrenheit</button></div><label>Selected city<input value={prefs.city.name} readOnly /></label></article>
    <article className="card"><h3>Privacy & data</h3><p>FrostGuard stores only app preferences, checklist progress, and local simulation history. Precise coordinates are not stored by default.</p><button className="danger-outline" onClick={clear}>Clear locally stored data</button></article>
    <article className="card"><h3>Weather notifications</h3><p>Browser alerts are optional and require your explicit permission. FrostGuard advisories are not official emergency warnings.</p><button className="secondary-btn" onClick={() => void requestNotifications()} disabled={notificationPermission === 'granted'}>{notificationPermission === 'granted' ? 'Browser notifications enabled' : notificationPermission === 'denied' ? 'Notifications blocked' : 'Enable browser notifications'}</button></article>
    <article className="card cloud-settings">
      <h3>Cloud Sync</h3>
      <dl>
        <div><dt>Mode</dt><dd>{cloud.configured ? (cloud.user ? 'Cloud account' : 'Local guest') : 'Guest Mode — Supabase not configured'}</dd></div>
        <div><dt>Status</dt><dd>{cloudStatusLabel}</dd></div>
        <div><dt>Realtime</dt><dd>{cloud.realtimeConnected ? 'Subscribed' : 'Not connected'}</dd></div>
        <div><dt>Last successful sync</dt><dd>{cloud.lastSyncedAt ? new Date(cloud.lastSyncedAt).toLocaleString() : 'Never'}</dd></div>
      </dl>
      {cloud.configured && !cloud.user && <div className="cloud-auth">
        <label>Authentication
          <select value={authMode} onChange={e => { setAuthMode(e.target.value as typeof authMode); setAuthMessage('') }}>
            <option value="link">Email sign-in link</option>
            <option value="signin">Sign in with password</option>
            <option value="signup">Create account</option>
            <option value="reset">Forgot password</option>
          </select>
        </label>
        <label>Email address<input type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" /></label>
        {(authMode === 'signin' || authMode === 'signup') && <label>Password<input type="password" autoComplete={authMode === 'signup' ? 'new-password' : 'current-password'} value={password} onChange={e => setPassword(e.target.value)} /></label>}
        <button className="primary-btn" disabled={authBusy || !email.trim() || ((authMode === 'signin' || authMode === 'signup') && !password)} onClick={() => void authenticate()}>
          {authBusy ? 'Please wait…' : authMode === 'signup' ? 'Create account' : authMode === 'signin' ? 'Sign in' : authMode === 'reset' ? 'Send recovery link' : 'Email me a sign-in link'}
        </button>
        {authMode === 'recovery' && <div>
          <label>New password<input type="password" autoComplete="new-password" value={recoveryPassword} onChange={e => setRecoveryPassword(e.target.value)} /></label>
          <button className="primary-btn" disabled={authBusy || !recoveryPassword} onClick={() => void saveNewPassword()}>Update password</button>
        </div>}
        {authMode !== 'reset' && <button className="secondary-btn" onClick={() => { setAuthMode('reset'); setAuthMessage('') }}>Forgot password?</button>}
      </div>}
      {cloud.user && authMode === 'recovery' && <div className="cloud-auth">
        <label>New password<input type="password" autoComplete="new-password" value={recoveryPassword} onChange={e => setRecoveryPassword(e.target.value)} /></label>
        <button className="primary-btn" disabled={authBusy || !recoveryPassword} onClick={() => void saveNewPassword()}>Update password</button>
      </div>}
      {cloud.user && <>
        <p className="small-note">{cloud.user.email}</p>
        <label>Display name<input value={profileDraft} onChange={event => setProfileDraft(event.target.value)} maxLength={80} placeholder="Optional display name" /></label>
        <button className="secondary-btn" onClick={() => void saveProfile()} disabled={authBusy}>Save profile</button>
        <label className="checkbox"><input type="checkbox" checked={cloud.cloudSyncEnabled} onChange={e => cloud.updateCloudSyncConsent(e.target.checked)} /><span>Enable Cloud Sync for this account. Turning it on uploads locally saved app data.</span></label>
        <div className="cloud-actions">
          <button className="secondary-btn" onClick={() => void cloud.syncNow()} disabled={!cloud.cloudSyncEnabled}>Sync now</button>
          <button className="secondary-btn" onClick={() => void cloud.syncNow()} disabled={!cloud.cloudSyncEnabled || cloud.status === 'syncing'}>Retry connection</button>
          <button className="secondary-btn" onClick={async () => { const error = await cloud.signOut(); setAuthMessage(error ?? 'Signed out. Local guest mode remains available.') }}>Sign out</button>
        </div>
        <button className="danger-outline" onClick={async () => { if (confirm('Delete all private cloud data for this account?')) setAuthMessage((await cloud.deleteCloudData()) ?? 'Cloud data deleted. Cloud Sync is now off to prevent automatic re-upload.') }}>Delete my cloud data</button>
      </>}
      {authMessage && <p className="map-message" role="status">{authMessage}</p>}
      <p className="small-note">No precise GPS coordinates are uploaded. Existing local data is only uploaded after explicit consent.</p>
    </article>
    <article className="card"><h3>Application</h3><dl><div><dt>Version</dt><dd>1.0.0</dd></div><div><dt>Language</dt><dd>English</dd></div><div><dt>AI status</dt><dd>Rules-based fallback available</dd></div></dl><p className="small-note">Weather: Open-Meteo · Map: OpenStreetMap · Gemini: optional server-side integration</p></article></div></div>
}

function ScopedAppShell() {
  const cloud = useSupabaseSync()
  return <AppShell key={cloud.user?.id ?? 'guest'} />
}

export default function App() {
  return <BrowserRouter><Routes><Route path="/" element={<Landing />} /><Route path="/app/*" element={<ScopedAppShell />} /></Routes></BrowserRouter>
}
