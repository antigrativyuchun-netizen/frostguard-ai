import { z } from 'zod'

const requestSchema = z.object({
  latitude: z.number().finite().min(-90).max(90),
  longitude: z.number().finite().min(-180).max(180),
  radiusKm: z.number().finite().min(1).max(50),
  categories: z.array(z.enum(['hospital','clinic','pharmacy','fire_station','police'])).min(1).max(5),
})

const cache = new Map<string, { expires: number; value: unknown }>()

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

  const filters = categories.map(category => {
    if (category === 'fire_station') return 'node["amenity"="fire_station"]'
    if (category === 'police') return 'node["amenity"="police"]'
    return `node["amenity"="${category}"]`
  }).join(';')
  const overpassQuery = `[out:json][timeout:18];(${filters}(around:${Math.round(radiusKm * 1000)},${latitude},${longitude}););out center tags;`
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 18_000)
  try {
    const response = await fetch('https://overpass-api.de/api/interpreter', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
        'Accept': 'application/json',
        'User-Agent': 'FrostGuardAI/1.0 (winter safety prototype)',
      },
      body: `data=${encodeURIComponent(overpassQuery)}`,
      signal: controller.signal,
    })
    if (!response.ok) {
      if (response.status === 429) return res.status(503).json({ error: 'The public facility provider is temporarily rate-limited.' })
      if (response.status === 504 || response.status === 502) return res.status(503).json({ error: 'The public facility provider timed out.' })
      return res.status(503).json({ error: 'The public facility provider is unavailable.' })
    }
    const data = await response.json()
    if (!Array.isArray(data?.elements)) return res.status(502).json({ error: 'The facility provider returned an invalid response.' })
    const value = { elements: data.elements.slice(0, 100) }
    cache.set(key, { expires: Date.now() + 5 * 60_000, value })
    return res.status(200).json(value)
  } catch {
    return res.status(503).json({ error: 'Facility search timed out or the provider could not be reached.' })
  } finally {
    clearTimeout(timeout)
  }
}
