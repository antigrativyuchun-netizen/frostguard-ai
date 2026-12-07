import { z } from 'zod'

const requestSchema = z.object({
  latitude: z.number().finite().min(-90).max(90),
  longitude: z.number().finite().min(-180).max(180),
  radiusKm: z.number().finite().min(1).max(50),
  categories: z.array(z.enum(['hospital','clinic','pharmacy','fire_station','police'])).min(1).max(5),
})

const cache = new Map<string, { expires: number; value: unknown }>()

function haversineKm(latitude1: number, longitude1: number, latitude2: number, longitude2: number) {
  const toRad = (value: number) => value * Math.PI / 180
  const dLat = toRad(latitude2 - latitude1)
  const dLon = toRad(longitude2 - longitude1)
  const a = Math.sin(dLat / 2) ** 2
    + Math.cos(toRad(latitude1)) * Math.cos(toRad(latitude2))
    * Math.sin(dLon / 2) ** 2
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

export default async function handler(req: any, res: any) {
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin')
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' })
  const parsed = requestSchema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: 'Invalid facility search request' })
  const { latitude, longitude, radiusKm, categories } = parsed.data
  const key = `${latitude.toFixed(3)}:${longitude.toFixed(3)}:${radiusKm}:${[...categories].sort().join(',')}`
  const cached = cache.get(key)
  if (cached && cached.expires > Date.now()) return res.status(200).json(cached.value)

  const filters = categories.map(category => `nwr["amenity"="${category === 'fire_station' ? 'fire_station' : category === 'police' ? 'police' : category}"]`).join(';')
  const overpassQuery = `[out:json][timeout:12];(${filters}(around:${Math.round(radiusKm * 1000)},${latitude},${longitude}););out center tags;`
  const providers = [
    'https://overpass.openstreetmap.fr/api/interpreter',
    'https://overpass.osm.ch/api/interpreter',
  ]
  try {
    let lastFailure = 'The public facility provider timed out.'
    const overallDeadline = Date.now() + 18_000
    for (const provider of providers) {
      if (Date.now() >= overallDeadline) break
      const controller = new AbortController()
      const timeout = setTimeout(() => controller.abort(), 8_000)
      try {
        const response = await fetch(`${provider}?data=${encodeURIComponent(overpassQuery)}`, {
          method: 'GET',
          headers: {
            'Accept': 'application/json',
            'User-Agent': 'FrostGuardAI/1.0 (winter safety preparedness)',
          },
          signal: controller.signal,
        })
        if (response.ok) {
          const data = await response.json()
          if (!Array.isArray(data?.elements)) {
            lastFailure = 'The facility provider returned an invalid response.'
            continue
          }
          const boundedElements = data.elements.filter((element: any) => {
            const elementLatitude = Number.isFinite(element.lat) ? element.lat : element.center?.lat
            const elementLongitude = Number.isFinite(element.lon) ? element.lon : element.center?.lon
            return Number.isFinite(elementLatitude)
              && Number.isFinite(elementLongitude)
              && haversineKm(latitude, longitude, elementLatitude, elementLongitude) <= radiusKm
          })
          if (data.elements.length > 0 && boundedElements.length === 0) {
            lastFailure = 'The facility provider returned locations outside the requested area.'
            continue
          }
          const value = { elements: boundedElements.slice(0, 100) }
          cache.set(key, { expires: Date.now() + 5 * 60_000, value })
          return res.status(200).json(value)
        }
        if (response.status === 429) lastFailure = 'The public facility provider is temporarily rate-limited.'
        else if ([502,504].includes(response.status)) lastFailure = 'The public facility provider timed out.'
        else lastFailure = 'The public facility provider is unavailable.'
      } catch {
        lastFailure = 'Facility search timed out or the provider could not be reached.'
      } finally {
        clearTimeout(timeout)
      }
    }
    return res.status(503).json({ error: lastFailure })
  } catch {
    return res.status(503).json({ error: 'Facility search could not be completed.' })
  }
}
