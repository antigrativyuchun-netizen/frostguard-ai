import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import type { City, WeatherData } from '../types'
import type { LocationPermission, LocationSource, LocationStatus } from '../types/location'
import { DEFAULT_CITY, fetchWeather, getCachedWeather } from '../services/weather.service'
import { KEYS, loadJson, saveJson } from '../utils/storage'
import { LocationContext } from './location-context'
import { getBrowserLocation } from '../services/location.service'
import { reverseGeocode } from '../services/geocoding.service'

export function LocationProvider({ children }: { children: ReactNode }) {
  const saved = loadJson<{ city: City; source: LocationSource } | null>(KEYS.location, null)
  const [activeCity, setActiveCity] = useState<City>(saved?.city ?? DEFAULT_CITY)
  const [source, setSource] = useState<LocationSource>(saved?.source ?? 'default')
  const [devicePosition, setDevicePosition] = useState<{ latitude: number; longitude: number; accuracy: number } | null>(null)
  const [permission, setPermission] = useState<LocationPermission>('unknown')
  const [status, setStatus] = useState<LocationStatus>('idle')
  const [error, setError] = useState<string | null>(null)
  const [lastLocationUpdate, setLastLocationUpdate] = useState<number | null>(null)
  const [weather, setWeather] = useState<WeatherData | null>(() => {
    const cached = getCachedWeather()
    return cached?.city.name === saved?.city.name ? cached : null
  })
  const [weatherStatus, setWeatherStatus] = useState<'live' | 'updating' | 'cached' | 'offline' | 'unavailable'>('updating')
  const weatherController = useRef<AbortController | null>(null)
  const weatherCityKey = useRef('')
  const locationRevision = useRef(0)
  const geolocationRequest = useRef(0)

  const refreshWeather = useCallback(async () => {
    weatherController.current?.abort()
    const controller = new AbortController()
    weatherController.current = controller
    const key = `${activeCity.latitude.toFixed(4)}:${activeCity.longitude.toFixed(4)}`
    if (weatherCityKey.current !== key) setWeatherStatus('updating')
    const timeout = window.setTimeout(() => controller.abort(), 12000)
    try {
      const result = await fetchWeather(activeCity, controller.signal)
      if (weatherController.current !== controller) return
      setWeather(result)
      setWeatherStatus('live')
      weatherCityKey.current = key
    } catch {
      if (weatherController.current !== controller) return
      const cached = getCachedWeather()
      if (cached && Math.abs(cached.city.latitude - activeCity.latitude) < 0.5 && Math.abs(cached.city.longitude - activeCity.longitude) < 0.5) {
        setWeather({ ...cached, cached: true })
        setWeatherStatus('cached')
      } else {
        setWeather(null)
        setWeatherStatus(navigator.onLine ? 'unavailable' : 'offline')
      }
    } finally {
      window.clearTimeout(timeout)
    }
  }, [activeCity])

  const selectCity = useCallback((city: City, nextSource: 'city' | 'map' | 'saved' = 'city') => {
    locationRevision.current += 1
    geolocationRequest.current += 1
    setActiveCity(city)
    setSource(nextSource)
    setStatus('ready')
    setError(null)
    setLastLocationUpdate(Date.now())
    if (nextSource === 'city' || nextSource === 'saved') {
      saveJson(KEYS.location, { city, source: nextSource })
    }
  }, [])

  const requestLocation = useCallback(() => {
    if (!navigator.geolocation) {
      setPermission('unsupported')
      setStatus('error')
      setError('Browser geolocation is unavailable.')
      return
    }
    setPermission('prompt')
    setStatus('loading')
    setError(null)
    const request = ++geolocationRequest.current
    const revision = locationRevision.current
    getBrowserLocation().then(async position => {
        const resolved = await reverseGeocode(position.latitude, position.longitude)
        setDevicePosition({
          latitude: position.latitude,
          longitude: position.longitude,
          accuracy: position.accuracy,
        })
        if (request !== geolocationRequest.current || revision !== locationRevision.current) return
        const currentCity: City = resolved ?? {
          name: 'Current location',
          latitude: position.latitude,
          longitude: position.longitude,
          country: undefined,
        }
        setPermission('granted')
        setActiveCity(currentCity)
        setSource('device')
        setStatus('ready')
        setLastLocationUpdate(Date.now())
        saveJson(KEYS.locationConsent, { granted: true, timestamp: Date.now() })
      }).catch(failure => {
        if (request !== geolocationRequest.current) return
        const denied = typeof failure === 'object' && failure !== null
          && 'code' in failure
          && (failure as { code: number }).code === 1
        setPermission(denied ? 'denied' : 'unknown')
        setStatus('error')
        setError(denied
          ? 'Location permission was denied. You can choose a city manually.'
          : 'Current location is unavailable or timed out. Choose a city or retry.')
      })
  }, [])

  const selectMapPosition = useCallback(async (latitude: number, longitude: number) => {
    const resolved = await reverseGeocode(latitude, longitude)
    selectCity(resolved ?? { name: 'Selected map location', latitude, longitude }, 'map')
  }, [selectCity])

  const clearLocationError = useCallback(() => setError(null), [])
  const clearDeviceLocation = useCallback(() => setDevicePosition(null), [])

  useEffect(() => {
    void refreshWeather()
  }, [activeCity, refreshWeather])

  useEffect(() => {
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') void refreshWeather()
    }, 12 * 60 * 1000)
    const online = () => void refreshWeather()
    const visibility = () => {
      if (document.visibilityState === 'visible') void refreshWeather()
    }
    window.addEventListener('online', online)
    document.addEventListener('visibilitychange', visibility)
    return () => {
      window.clearInterval(interval)
      window.removeEventListener('online', online)
      document.removeEventListener('visibilitychange', visibility)
      weatherController.current?.abort()
    }
  }, [refreshWeather])

  useEffect(() => {
    if (!navigator.permissions || !navigator.geolocation) return
    navigator.permissions.query({ name: 'geolocation' }).then(result => {
      setPermission(result.state as LocationPermission)
      const consent = loadJson<{ granted?: boolean }>(KEYS.locationConsent, {})
      if (result.state === 'granted' && consent.granted) requestLocation()
      result.onchange = () => {
        setPermission(result.state as LocationPermission)
        if (result.state === 'granted') {
          const latestConsent = loadJson<{ granted?: boolean }>(KEYS.locationConsent, {})
          if (latestConsent.granted) requestLocation()
        }
      }
    }).catch(() => undefined)
  }, [requestLocation])

  useEffect(() => {
    const consent = loadJson<{ granted?: boolean }>(KEYS.locationConsent, {})
    if (consent.granted) requestLocation()
  }, [requestLocation])

  return (
    <LocationContext.Provider value={{
      activeCity,
      devicePosition,
      source,
      permission,
      status,
      error,
      lastUpdated: lastLocationUpdate,
      weather,
      weatherStatus,
      selectCity,
      useMyLocation: requestLocation,
      refreshWeather,
      selectMapPosition,
      clearLocationError,
      clearDeviceLocation,
    }}>
      {children}
    </LocationContext.Provider>
  )
}
