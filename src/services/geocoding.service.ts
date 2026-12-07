import type { City } from '../types'

const provider = import.meta.env.VITE_GEOCODING_PROVIDER ?? 'bigdatacloud'

export async function reverseGeocode(latitude: number, longitude: number, signal?: AbortSignal): Promise<City | null> {
  if (provider !== 'bigdatacloud') return null

  const controller = new AbortController()
  const timeout = window.setTimeout(() => controller.abort(), 8000)
  const combined = signal
  if (combined) combined.addEventListener('abort', () => controller.abort(), { once: true })

  const url = new URL('https://api.bigdatacloud.net/data/reverse-geocode-client')
  url.searchParams.set('latitude', String(latitude))
  url.searchParams.set('longitude', String(longitude))
  url.searchParams.set('localityLanguage', 'en')

  try {
    const response = await fetch(url, { signal: controller.signal })
    if (!response.ok) return null
    const data = await response.json()

    const name = data.city || data.locality || data.principalSubdivision
    if (!name) return null

    return {
      name,
      admin1: data.principalSubdivision,
      country: data.countryName,
      latitude,
      longitude,
      timezone: data.timezone?.ianaId,
    }
  } catch {
    return null
  } finally {
    window.clearTimeout(timeout)
  }
}
