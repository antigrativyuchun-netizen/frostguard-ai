import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import type { City, WeatherData } from '../types'
import type { LocationPermission, LocationSource, LocationStatus } from '../types/location'
import { fetchWeather, getCachedWeather } from '../services/weather.service'
import { KEYS, loadJson, saveJson } from '../utils/storage'
import { LocationContext } from './location-context'
import { getBrowserLocation } from '../services/location.service'
import { reverseGeocode } from '../services/geocoding.service'

export function LocationProvider({ children }: { children: ReactNode }) {
  const saved = loadJson<{ city: City; source: LocationSource } | null>(KEYS.location, null)
  const initialCity = saved?.city ?? null
  const [activeCity, setActiveCity] = useState<City | null>(initialCity)
  const [source, setSource] = useState<LocationSource>(saved?.source ?? 'default')
  const [devicePosition, setDevicePosition] = useState<{ latitude: number; longitude: number; accuracy: number } | null>(null)
  const [permission, setPermission] = useState<LocationPermission>('unknown')
  const [status, setStatus] = useState<LocationStatus>('idle')
  const [error, setError] = useState<string | null>(null)
  const [lastLocationUpdate, setLastLocationUpdate] = useState<number | null>(null)
  const [weather, setWeather] = useState<WeatherData | null>(() => {
    return initialCity ? getCachedWeather(initialCity) : null
  })
  const [weatherStatus, setWeatherStatus] = useState<'live' | 'updating' | 'cached' | 'offline' | 'unavailable'>(weather ? 'cached' : 'updating')
  const [lastWeatherCheckedAt, setLastWeatherCheckedAt] = useState<number | null>(() => weather?.fetchedAt ?? null)
  const [nextWeatherRefreshAt, setNextWeatherRefreshAt] = useState<number | null>(() => weather?.fetchedAt ? weather.fetchedAt + 60_000 : null)
  const weatherRef = useRef(weather)
  const weatherRequest = useRef<{ key: string; controller: AbortController; promise: Promise<void> } | null>(null)
  const weatherFailures = useRef(new Map<string, number>())
  const weatherRetryAfter = useRef(new Map<string, number>())
  const locationRevision = useRef(0)
  const geolocationRequest = useRef(0)

  const refreshWeather = useCallback(async (force = false) => {
    if (!activeCity) {
      setWeather(null)
      setWeatherStatus('unavailable')
      setNextWeatherRefreshAt(null)
      return
    }
    const key = `${activeCity.latitude.toFixed(4)}:${activeCity.longitude.toFixed(4)}`
    const currentRequest = weatherRequest.current
    if (currentRequest?.key === key) return currentRequest.promise
    if (currentRequest) currentRequest.controller.abort()
    const now = Date.now()
    if (!navigator.onLine) {
      setWeatherStatus('offline')
      return
    }
    if (!force && (weatherRetryAfter.current.get(key) ?? 0) > now) {
      setNextWeatherRefreshAt(weatherRetryAfter.current.get(key) ?? null)
      return
    }
    const controller = new AbortController()
    if (!weatherRef.current || `${weatherRef.current.city.latitude.toFixed(4)}:${weatherRef.current.city.longitude.toFixed(4)}` !== key) setWeatherStatus('updating')
    setLastWeatherCheckedAt(now)
    const timeout = window.setTimeout(() => controller.abort(), 12000)
    const request = { key, controller, promise: Promise.resolve() }
    request.promise = (async () => {
      try {
        const result = await fetchWeather(activeCity, controller.signal)
        if (weatherRequest.current !== request) return
        weatherRef.current = result
        setWeather(result)
        setWeatherStatus('live')
        weatherFailures.current.delete(key)
        weatherRetryAfter.current.delete(key)
        setNextWeatherRefreshAt(Date.now() + 60_000)
      } catch {
        if (weatherRequest.current !== request) return
        if (controller.signal.aborted) return
        const failureCount = (weatherFailures.current.get(key) ?? 0) + 1
        const retryAt = Date.now() + Math.min(5 * 60_000, 15_000 * 2 ** (failureCount - 1))
        weatherFailures.current.set(key, failureCount)
        weatherRetryAfter.current.set(key, retryAt)
        setNextWeatherRefreshAt(retryAt)
        const cached = getCachedWeather(activeCity)
        if (cached) {
          weatherRef.current = cached
          setWeather(cached)
          setWeatherStatus('cached')
        } else {
          weatherRef.current = null
          setWeather(null)
          setWeatherStatus(navigator.onLine ? 'unavailable' : 'offline')
        }
      } finally {
        window.clearTimeout(timeout)
        if (weatherRequest.current === request) weatherRequest.current = null
      }
    })()
    weatherRequest.current = request
    return request.promise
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
  const clearSelectedLocation = useCallback(() => {
    locationRevision.current += 1
    geolocationRequest.current += 1
    setActiveCity(null)
    setSource('default')
    setDevicePosition(null)
    setStatus('idle')
    setError(null)
    setWeather(null)
    weatherRef.current = null
    setWeatherStatus('unavailable')
    setNextWeatherRefreshAt(null)
    localStorage.removeItem(KEYS.location)
  }, [])

  useEffect(() => {
    void refreshWeather()
  }, [activeCity, refreshWeather])

  useEffect(() => {
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible' && navigator.onLine) void refreshWeather()
    }, 60_000)
    const online = () => void refreshWeather(true)
    const visibility = () => {
      if (document.visibilityState === 'visible' && navigator.onLine) void refreshWeather()
    }
    window.addEventListener('online', online)
    document.addEventListener('visibilitychange', visibility)
    return () => {
      window.clearInterval(interval)
      window.removeEventListener('online', online)
      document.removeEventListener('visibilitychange', visibility)
      weatherRequest.current?.controller.abort()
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
      lastWeatherCheckedAt,
      nextWeatherRefreshAt,
      selectCity,
      useMyLocation: requestLocation,
      refreshWeather,
      selectMapPosition,
      clearLocationError,
      clearDeviceLocation,
      clearSelectedLocation,
    }}>
      {children}
    </LocationContext.Provider>
  )
}
