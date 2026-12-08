import { createContext } from 'react'
import type { City, WeatherData } from '../types'
import type { LocationState } from '../types/location'

export type LocationContextValue = LocationState & {
  weather: WeatherData | null
  weatherStatus: 'live' | 'updating' | 'cached' | 'offline' | 'unavailable'
  lastWeatherCheckedAt: number | null
  nextWeatherRefreshAt: number | null
  selectCity: (city: City, source?: 'city' | 'map' | 'saved') => void
  useMyLocation: () => void
  refreshWeather: (force?: boolean) => Promise<void>
  selectMapPosition: (latitude: number, longitude: number) => Promise<void>
  clearLocationError: () => void
  clearDeviceLocation: () => void
  clearSelectedLocation: () => void
}

export const LocationContext = createContext<LocationContextValue | null>(null)
