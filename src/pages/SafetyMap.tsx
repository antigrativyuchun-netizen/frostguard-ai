import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { MapContainer, TileLayer, Marker, Popup, Circle, useMap, useMapEvents } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { AlertCircle, LocateFixed, MapPin, Navigation, Search, Share2, X } from 'lucide-react'
import type { City, WeatherData } from '../types'
import { fetchWeather, searchCities } from '../services/weather.service'
import { useLocationContext } from '../hooks/useLocation'

export type FacilityCategory = 'hospital' | 'clinic' | 'pharmacy' | 'fire_station' | 'police'
export type Facility = {
  id: string
  name: string
  category: FacilityCategory
  latitude: number
  longitude: number
  distanceKm: number
  tags: Record<string, string>
}

const SafetyMap3D = lazy(() => import('./SafetyMap3D'))

const categoryLabels: Record<FacilityCategory, string> = {
  hospital: 'Hospitals',
  clinic: 'Clinics',
  pharmacy: 'Pharmacies',
  fire_station: 'Fire stations',
  police: 'Police stations',
}

const categoryColors: Record<FacilityCategory, string> = {
  hospital: '#ef4444',
  clinic: '#8b5cf6',
  pharmacy: '#22c55e',
  fire_station: '#f59e0b',
  police: '#38bdf8',
}

const facilityCache = new Map<string, Facility[]>()
const facilityRequests = new Map<string, Promise<Facility[]>>()

function distanceKm(a: [number, number], b: [number, number]) {
  const toRad = (value: number) => value * Math.PI / 180
  const earthRadiusKm = 6371
  const dLat = toRad(b[0] - a[0])
  const dLon = toRad(b[1] - a[1])
  const lat1 = toRad(a[0])
  const lat2 = toRad(b[0])
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2
  return earthRadiusKm * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h))
}

function Recenter({ city }: { city: City }) {
  const map = useMap()
  useEffect(() => {
    map.setView([city.latitude, city.longitude], 11)
  }, [city, map])
  return null
}

function MapClick({ onSelect }: { onSelect: (latitude: number, longitude: number) => void }) {
  useMapEvents({
    click: event => onSelect(event.latlng.lat, event.latlng.lng),
  })
  return null
}

function MapResize({ fullscreen }: { fullscreen: boolean }) {
  const map = useMap()
  useEffect(() => {
    const timer = window.setTimeout(() => map.invalidateSize(), 120)
    const observer = new ResizeObserver(() => map.invalidateSize())
    const container = map.getContainer()
    observer.observe(container)
    return () => {
      window.clearTimeout(timer)
      observer.disconnect()
    }
  }, [map, fullscreen])
  return null
}

export default function SafetyMap({ city, onCityChange }: { city: City | null; onCityChange?: (city: City) => void }) {
  const locationContext = useLocationContext()
  const activeMapCity: City = city ?? { name: 'Choose a location', latitude: 20, longitude: 0 }
  const userLocation = locationContext.devicePosition
  const [consentOpen, setConsentOpen] = useState(false)
  const [fullscreen, setFullscreen] = useState(false)
  const [message, setMessage] = useState('')
  const [tileError, setTileError] = useState(false)
  const [mapLoading, setMapLoading] = useState(true)
  const [query, setQuery] = useState('')
  const [cityResults, setCityResults] = useState<City[]>([])
  const [categories, setCategories] = useState<FacilityCategory[]>(['hospital', 'clinic', 'pharmacy'])
  const [radiusKm, setRadiusKm] = useState(10)
  const [facilities, setFacilities] = useState<Facility[]>([])
  const [selectedFacility, setSelectedFacility] = useState<Facility | null>(null)
  const [facilityLoading, setFacilityLoading] = useState(false)
  const [facilityError, setFacilityError] = useState('')
  const [mapMode, setMapMode] = useState<'2d' | '3d'>('2d')
  const [mapModeSwitching, setMapModeSwitching] = useState(false)
  const [recenterKey, setRecenterKey] = useState(0)
  const [pendingPosition, setPendingPosition] = useState<{ latitude: number; longitude: number } | null>(null)
  const [previewWeather, setPreviewWeather] = useState<WeatherData | null>(null)
  const [previewLoading, setPreviewLoading] = useState(false)
  const [previewError, setPreviewError] = useState('')
  const mapRef = useRef<L.Map | null>(null)
  const mapModeSwitchTimeout = useRef<number | null>(null)
  const facilityController = useRef<AbortController | null>(null)
  const searchFacilitiesRef = useRef<() => Promise<void>>(async () => {})
  const automaticSearchKey = useRef('')

  useEffect(() => {
    const close = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setConsentOpen(false)
        setFullscreen(false)
        setSelectedFacility(null)
      }
    }
    window.addEventListener('keydown', close)
    return () => window.removeEventListener('keydown', close)
  }, [])

  useEffect(() => {
    if (locationContext.error) setMessage(locationContext.error)
  }, [locationContext.error])

  useEffect(() => {
    if (!query.trim()) return
    const controller = new AbortController()
    const timer = window.setTimeout(async () => {
      try {
        setCityResults(await searchCities(query, controller.signal))
      } catch {
        if (!controller.signal.aborted) setCityResults([])
      }
    }, 350)
    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [query])

  const referencePoint = useMemo<[number, number]>(
    () => [activeMapCity.latitude, activeMapCity.longitude],
    [activeMapCity.latitude, activeMapCity.longitude],
  )

  const searchFacilities = async () => {
    if (!city) {
      setFacilities([])
      setFacilityError('Choose a location before searching for facilities.')
      return
    }
    if (!categories.length) {
      setFacilities([])
      setFacilityError('Select at least one facility category.')
      return
    }
    const meterRadius = Math.min(50000, radiusKm * 1000)
    const cacheKey = `${referencePoint[0].toFixed(3)}:${referencePoint[1].toFixed(3)}:${meterRadius}:${categories.join(',')}`
    if (facilityCache.has(cacheKey)) {
      setFacilities(facilityCache.get(cacheKey) ?? [])
      setFacilityError('')
      setFacilityLoading(false)
      return
    }
    facilityController.current?.abort()
    const controller = new AbortController()
    facilityController.current = controller
    const timeout = window.setTimeout(() => controller.abort(), 20_000)
    setFacilityLoading(true)
    setFacilityError('')
    setSelectedFacility(null)
    try {
      let request = facilityRequests.get(cacheKey)
      if (!request) {
        request = fetch('/api/facilities', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          latitude: referencePoint[0],
          longitude: referencePoint[1],
          radiusKm,
          categories,
        }),
        signal: controller.signal,
        }).then(async response => {
          if (!response.ok) {
            const payload = await response.json().catch(() => null)
            throw new Error(payload?.error || (response.status === 429
              ? 'Rate limited by the public facility provider.'
              : 'Facility provider is unavailable.'))
          }
          const data = await response.json()
          return (Array.isArray(data.elements) ? data.elements : [])
        .filter((element: any) => {
          const latitude = Number.isFinite(element.lat) ? element.lat : element.center?.lat
          const longitude = Number.isFinite(element.lon) ? element.lon : element.center?.lon
          return Number.isFinite(latitude) && Number.isFinite(longitude)
        })
        .map((element: any) => {
          const tags = element.tags ?? {}
          const latitude = Number.isFinite(element.lat) ? element.lat : element.center.lat
          const longitude = Number.isFinite(element.lon) ? element.lon : element.center.lon
          const category = categories.find(value => {
            if (value === 'fire_station') return tags.amenity === 'fire_station'
            if (value === 'police') return tags.amenity === 'police'
            return tags.amenity === value
          }) ?? categories[0]
          return {
            id: String(element.id),
            name: tags.name || tags['name:en'] || 'Unnamed facility',
            category,
            latitude,
            longitude,
            distanceKm: distanceKm(referencePoint, [latitude, longitude]),
            tags,
          }
        })
        .sort((a: Facility, b: Facility) => a.distanceKm - b.distanceKm)
        .slice(0, 100)
        }).finally(() => facilityRequests.delete(cacheKey))
        facilityRequests.set(cacheKey, request)
      }
      const mapped = await request
      facilityCache.set(cacheKey, mapped)
      setFacilities(mapped)
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError')) {
        setFacilityError(error instanceof Error ? error.message : 'Facility search is unavailable.')
      }
    } finally {
      window.clearTimeout(timeout)
      if (!controller.signal.aborted) setFacilityLoading(false)
    }
  }

  searchFacilitiesRef.current = searchFacilities

  useEffect(() => {
    if (!categories.length) return
    if (!city) {
      setFacilities([])
      setFacilityLoading(false)
      return
    }
    const key = `${city.latitude.toFixed(4)}:${city.longitude.toFixed(4)}`
    if (automaticSearchKey.current === key) return
    automaticSearchKey.current = key
    void searchFacilitiesRef.current()
  }, [city?.latitude, city?.longitude, categories.length])

  useEffect(() => () => facilityController.current?.abort(), [])
  useEffect(() => () => {
    if (mapModeSwitchTimeout.current !== null) window.clearTimeout(mapModeSwitchTimeout.current)
  }, [])

  useEffect(() => {
    if (!pendingPosition) {
      setPreviewWeather(null)
      setPreviewError('')
      setPreviewLoading(false)
      return
    }
    const controller = new AbortController()
    setPreviewWeather(null)
    setPreviewError('')
    setPreviewLoading(true)
    fetchWeather({
      name: 'Selected map location',
      latitude: pendingPosition.latitude,
      longitude: pendingPosition.longitude,
    }, controller.signal)
      .then(result => setPreviewWeather(result))
      .catch(error => {
        if (!controller.signal.aborted) setPreviewError(error instanceof Error ? error.message : 'Weather preview is unavailable.')
      })
      .finally(() => {
        if (!controller.signal.aborted) setPreviewLoading(false)
      })
    return () => controller.abort()
  }, [pendingPosition])

  const grantLocation = () => {
    setMessage('Requesting location…')
    setConsentOpen(false)
    locationContext.useMyLocation()
  }

  const applyMapPosition = async () => {
    if (!pendingPosition) return
    await locationContext.selectMapPosition(pendingPosition.latitude, pendingPosition.longitude)
    setPendingPosition(null)
    setMessage('Map location applied to weather and all app pages.')
  }

  const clearLocation = () => {
    locationContext.clearSelectedLocation()
    setPendingPosition(null)
    setFacilities([])
    setSelectedFacility(null)
    setMessage('Browser location and map selection cleared.')
  }

  const copyLocation = async () => {
    const point = [activeMapCity.latitude, activeMapCity.longitude]
    const url = `https://www.openstreetmap.org/?mlat=${point[0]}&mlon=${point[1]}#map=13/${point[0]}/${point[1]}`
    try {
      await navigator.clipboard.writeText(url)
      setMessage('Location link copied.')
    } catch {
      setMessage('Unable to copy automatically. Use the selected coordinates instead.')
    }
  }

  const shareLocation = async () => {
    const point = [activeMapCity.latitude, activeMapCity.longitude]
    const url = `https://www.openstreetmap.org/?mlat=${point[0]}&mlon=${point[1]}#map=13/${point[0]}/${point[1]}`
    if (navigator.share) {
      try {
        await navigator.share({ title: 'FrostGuard location preview', text: 'Location preview', url })
      } catch {
        setMessage('Location sharing was cancelled.')
      }
    } else {
      await copyLocation()
    }
  }

  const selectCityResult = (selected: City) => {
    onCityChange?.(selected)
    setQuery('')
    setCityResults([])
    setFacilities([])
    setSelectedFacility(null)
  }

  const toggleCategory = (category: FacilityCategory) => {
    setCategories(current => current.includes(category) ? current.filter(value => value !== category) : [...current, category])
  }

  const facilityIcon = (facility: Facility) => L.divIcon({
    className: 'facility-marker',
    html: `<div style="background:${categoryColors[facility.category]}"></div>`,
    iconSize: [26, 26],
    iconAnchor: [13, 13],
  })

  return (
    <div className="map-page">
      <div className="page-heading map-heading">
        <div><p className="eyebrow">CONSENT-BASED LOCATION</p><h1>Safety map</h1></div>
        <button className="secondary-btn" onClick={() => setConsentOpen(true)}><LocateFixed /> Use my location</button>
      </div>
      <div className="map-search-row">
        <div className="map-city-search">
          <Search />
          <input aria-label="Search map city" value={query} onChange={event => { setQuery(event.target.value); if (!event.target.value.trim()) setCityResults([]) }} placeholder="Search city or place" />
          {cityResults.length > 0 && <div className="search-results map-search-results">
            {cityResults.slice(0, 6).map(result => (
              <button key={`${result.name}-${result.latitude}-${result.longitude}`} onClick={() => selectCityResult(result)}>
                <strong>{result.name}</strong><span>{result.admin1 ? `${result.admin1}, ` : ''}{result.country}</span>
              </button>
            ))}
          </div>}
        </div>
        <span className="map-reference"><MapPin /> {city?.name ?? 'Choose a location'}</span>
      </div>
      <div className="facility-toolbar" aria-label="Facility filters">
        {(['hospital', 'clinic', 'pharmacy', 'fire_station', 'police'] as FacilityCategory[]).map(category => (
          <button key={category} className={categories.includes(category) ? 'active' : ''} onClick={() => toggleCategory(category)}>
            <span style={{ background: categoryColors[category] }} /> {categoryLabels[category]}
          </button>
        ))}
        <label>Radius<select value={radiusKm} onChange={event => setRadiusKm(Number(event.target.value))}><option value={5}>5 km</option><option value={10}>10 km</option><option value={25}>25 km</option><option value={50}>50 km</option></select></label>
        <button className="primary-btn search-area" onClick={searchFacilities} disabled={facilityLoading}>Search this area</button>
      </div>
      <div className="map-layout real-map-layout">
        <div className={`map-card ${fullscreen ? 'fullscreen' : ''}`}>
          {mapLoading && mapMode === '2d' && <div className="map-loading">Loading map tiles…</div>}
          {tileError && mapMode === '2d' && <div className="map-tile-error"><AlertCircle /> Map tiles could not be loaded. Check your connection.</div>}
          <div className="map-toolbar">
            <button className={`secondary-btn map-mode-toggle ${mapMode === '3d' ? 'active' : ''}`} disabled={mapModeSwitching} onClick={() => {
              setMessage('')
              if (mapMode === '2d') {
                setMapModeSwitching(true)
                mapModeSwitchTimeout.current = window.setTimeout(() => {
                  mapModeSwitchTimeout.current = null
                  setMapModeSwitching(false)
                  setMapMode('3d')
                }, 300)
                return
              }
              setMapMode('2d')
            }} aria-label={mapModeSwitching ? 'Preparing 3D terrain map' : mapMode === '2d' ? 'Enable 3D terrain map' : 'Return to 2D safety map'}>{mapModeSwitching ? 'Preparing 3D…' : mapMode === '2d' ? '3D terrain' : '2D map'}</button>
            <button className="icon-btn" onClick={() => mapMode === '2d' ? mapRef.current?.setView(referencePoint, 11) : setRecenterKey(key => key + 1)} aria-label="Recenter map"><LocateFixed /></button>
            <button className="icon-btn" onClick={() => setFullscreen(value => !value)} aria-label={fullscreen ? 'Exit full screen' : 'Enter full screen'}>{fullscreen ? <X /> : <MapPin />}</button>
          </div>
          {mapMode === '2d' ? <MapContainer
              ref={mapRef}
              center={[activeMapCity.latitude, activeMapCity.longitude]}
              zoom={11}
              scrollWheelZoom
            >
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                eventHandlers={{
                  loading: () => setMapLoading(true),
                  load: () => { setMapLoading(false); setTileError(false) },
                  tileerror: () => setTileError(true),
                }}
              />
              <Recenter city={activeMapCity} />
              <MapClick onSelect={(latitude, longitude) => setPendingPosition({ latitude, longitude })} />
              <MapResize fullscreen={fullscreen} />
              <Marker position={[activeMapCity.latitude, activeMapCity.longitude]} icon={L.divIcon({ className: 'custom-marker', html: '<div></div>', iconSize: [28, 28] })}>
                <Popup><strong>{activeMapCity.name}</strong><br />Selected location{locationContext.weather ? <><br />Weather: {locationContext.weather.temperature ?? '--'}°C · code {locationContext.weather.code}</> : null}</Popup>
              </Marker>
              {userLocation && <>
                <Circle center={[userLocation.latitude, userLocation.longitude]} radius={Math.max(userLocation.accuracy, 20)} pathOptions={{ color: '#38bdf8', fillColor: '#38bdf8', fillOpacity: 0.12 }} />
                <Marker position={[userLocation.latitude, userLocation.longitude]} icon={L.divIcon({ className: 'user-marker', html: '', iconSize: [18, 18] })}><Popup>Your GPS location · accuracy {Math.round(userLocation.accuracy)} m</Popup></Marker>
              </>}
              {pendingPosition && <Marker position={[pendingPosition.latitude, pendingPosition.longitude]} icon={L.divIcon({ className: 'custom-marker pending-marker', html: '<div></div>', iconSize: [28, 28] })}><Popup>Map position pending application</Popup></Marker>}
              {facilities.map(facility => (
                <Marker key={facility.id} position={[facility.latitude, facility.longitude]} icon={facilityIcon(facility)} eventHandlers={{ click: () => setSelectedFacility(facility) }}>
                  <Popup><strong>{facility.name}</strong><br />{categoryLabels[facility.category]}</Popup>
                </Marker>
              ))}
            </MapContainer> : <Suspense fallback={<div className="map-loading">Loading 3D map…</div>}><SafetyMap3D
              city={activeMapCity}
              facilities={facilities}
              selectedFacility={selectedFacility}
              userLocation={userLocation}
              pendingPosition={pendingPosition}
              fullscreen={fullscreen}
              recenterKey={recenterKey}
              onFacilitySelect={setSelectedFacility}
              onMapSelect={(latitude, longitude) => setPendingPosition({ latitude, longitude })}
              onUnavailable={message => { setMessage(message); setMapMode('2d') }}
            /></Suspense>}
          {mapMode === '3d' && <span className="map-3d-credit">Real building geometry and elevation terrain; coverage varies. OpenFreeMap/OpenMapTiles, OpenStreetMap, and Mapterhorn.</span>}
        </div>
        <aside className="card facility-sidebar">
          {selectedFacility ? (
            <div className="facility-detail">
              <div className="card-head"><div><span>{categoryLabels[selectedFacility.category]}</span><h3>{selectedFacility.name}</h3></div><button className="icon-btn" aria-label="Close facility details" onClick={() => setSelectedFacility(null)}><X /></button></div>
              <p><b>{selectedFacility.distanceKm.toFixed(1)} km straight-line distance</b></p>
              {selectedFacility.tags.addr_full && <p>{selectedFacility.tags.addr_full}</p>}
              <p className="small-note">OpenStreetMap information may be incomplete or outdated. No availability or emergency-shelter status is verified.</p>
              <a className="secondary-btn" href={`https://www.google.com/maps/dir/?api=1&destination=${selectedFacility.latitude},${selectedFacility.longitude}`} target="_blank" rel="noreferrer"><Navigation /> Open directions</a>
              <a className="secondary-btn" href={`https://www.openstreetmap.org/?mlat=${selectedFacility.latitude}&mlon=${selectedFacility.longitude}#map=17/${selectedFacility.latitude}/${selectedFacility.longitude}`} target="_blank" rel="noreferrer">Open in OpenStreetMap</a>
            </div>
          ) : (
            <div>
              <div className="card-head"><div><span>NEARBY FACILITIES</span><h3>{facilityLoading ? 'Searching…' : `${facilities.length} result${facilities.length === 1 ? '' : 's'}`}</h3></div></div>
              {facilityError ? <div className="facility-error"><p><AlertCircle /> {facilityError}</p><div className="facility-error-actions"><button className="secondary-btn" onClick={() => void searchFacilities()} disabled={facilityLoading}>Retry search</button><a className="secondary-btn" href={`https://www.openstreetmap.org/search?query=${encodeURIComponent(categories[0] ?? 'hospital')}#map=13/${referencePoint[0]}/${referencePoint[1]}`} target="_blank" rel="noreferrer">Open external OpenStreetMap search</a></div></div> : facilityLoading ? <p className="small-note">Searching public OpenStreetMap facility providers…</p> : facilities.length === 0 ? <div className="facility-empty"><MapPin /><p>Use “Search this area” to find nearby public facilities.</p></div> : (
                <div className="facility-list">
                  {facilities.map(facility => (
                    <button key={facility.id} onClick={() => {
                      setSelectedFacility(facility)
                      mapRef.current?.setView([facility.latitude, facility.longitude], 15)
                    }}>
                      <span style={{ background: categoryColors[facility.category] }} />
                      <div><b>{facility.name}</b><small>{categoryLabels[facility.category]} · {facility.distanceKm.toFixed(1)} km straight-line</small></div>
                    </button>
                  ))}
                </div>
              )}
              <p className="facility-source small-note">Source: OpenStreetMap via Overpass. Straight-line distances are approximate and not driving routes or winter-safety assessments.</p>
            </div>
          )}
        </aside>
      </div>
      <div className="map-actions location-actions">
        {pendingPosition && <button className="primary-btn" onClick={() => void applyMapPosition()}>Use this location for weather</button>}
        <button className="secondary-btn" onClick={copyLocation}>Copy location link</button>
        <button className="secondary-btn" onClick={shareLocation}><Share2 /> Share location</button>
        {(pendingPosition || userLocation) && <button className="danger-outline" onClick={clearLocation}>Clear location</button>}
      </div>
      {pendingPosition && <article className="card map-weather-preview" aria-live="polite">
        <div className="card-head"><div><span>OPEN-METEO PREVIEW</span><h3>Selected map coordinates</h3></div></div>
        {previewLoading ? <p>Loading forecast for {pendingPosition.latitude.toFixed(3)}, {pendingPosition.longitude.toFixed(3)}…</p>
          : previewWeather ? <p>{previewWeather.city.name}: {previewWeather.temperature ?? '--'}°C · {previewWeather.city.timezone ?? 'local time'} · data time {previewWeather.dataTimestamp ?? 'unavailable'}</p>
            : <p>{previewError || 'Weather preview is unavailable.'}</p>}
      </article>}
      {message && <p className="map-message" role="status">{message}</p>}
      {consentOpen && <div className="modal-backdrop" role="dialog" aria-modal="true"><div className="modal"><h2>Use my location?</h2><p>Browser geolocation will obtain your coordinates to center the map and optionally search nearby facilities. It is used only after this consent and is not permanently stored or sent to Gemini.</p><p className="small-note">OpenStreetMap and Overpass receive the selected reference point only when you run a facility search.</p><div className="modal-actions"><button className="secondary-btn" onClick={() => setConsentOpen(false)}>Cancel</button><button className="primary-btn" onClick={grantLocation}>Allow location</button></div></div></div>}
    </div>
  )
}
