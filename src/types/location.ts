import type { City } from '../types'

export type LocationSource = 'device' | 'city' | 'map' | 'saved' | 'default'
export type LocationPermission = 'unknown' | 'prompt' | 'granted' | 'denied' | 'unsupported'
export type LocationStatus = 'idle' | 'loading' | 'ready' | 'error'

export interface LocationState {
  activeCity: City | null
  devicePosition: { latitude: number; longitude: number; accuracy: number } | null
  source: LocationSource
  permission: LocationPermission
  status: LocationStatus
  error: string | null
  lastUpdated: number | null
}
