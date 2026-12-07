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

  const filters = categories.map(category => `nwr["amenity"="${category === 'fire_station' ? 'fire_station' : category === 'police' ? 'police' : category}"]`).join(';')
  const overpassQuery = `[out:json][timeout:12];(${filters}(around:${Math.round(radiusKm * 1000)},${latitude},${longitude}););out center tags;`
  const providers = [
    'https://overpass-api.de/api/interpreter',
    'https://overpass.kumi.systems/api/interpreter',
  ]
  try {
    let lastFailure = 'The public facility provider timed out.'
    for (const provider of providers) {
      for (let attempt = 0; attempt < 2; attempt += 1) {
        const controller = new AbortController()
        const timeout = setTimeout(() => controller.abort(), 12_000)
        try {
          const response = await fetch(provider, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
              'Accept': 'application/json',
              'User-Agent': 'FrostGuardAI/1.0 (winter safety preparedness)',
            },
            body: `data=${encodeURIComponent(overpassQuery)}`,
            signal: controller.signal,
          })
          if (response.ok) {
            const data = await response.json()
            if (!Array.isArray(data?.elements)) {
              lastFailure = 'The facility provider returned an invalid response.'
              continue
            }
            const value = { elements: data.elements.slice(0, 100) }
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
        if (attempt === 0) await new Promise(resolve => setTimeout(resolve, 400))
      }
    }
    return res.status(503).json({ error: lastFailure })
  } catch {
    return res.status(503).json({ error: 'Facility search could not be completed.' })
  }
}
