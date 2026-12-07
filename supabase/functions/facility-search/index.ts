import { z } from 'zod'

const requestSchema = z.object({
  latitude: z.number().finite().min(-90).max(90),
  longitude: z.number().finite().min(-180).max(180),
  radiusKm: z.number().finite().min(1).max(50),
  categories: z.array(z.enum(['hospital','clinic','pharmacy','fire_station','police'])).min(1).max(5),
})

Deno.serve(async req => {
  if (req.method !== 'POST') return new Response(JSON.stringify({ error: 'Method not allowed' }), { status: 405 })
  let body: unknown
  try { body = await req.json() } catch { return new Response(JSON.stringify({ error: 'Invalid JSON' }), { status: 400 }) }
  const parsed = requestSchema.safeParse(body)
  if (!parsed.success) return new Response(JSON.stringify({ error: 'Invalid facility search request' }), { status: 400 })
  const { latitude, longitude, radiusKm, categories } = parsed.data
  const filters = categories.map(category => category === 'fire_station'
    ? 'node["amenity"="fire_station"]'
    : category === 'police'
      ? 'node["amenity"="police"]'
      : `node["amenity"="${category}"]`).join(';')
  const query = `[out:json][timeout:18];(${filters}(around:${Math.round(radiusKm * 1000)},${latitude},${longitude}););out center tags;`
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
      body: `data=${encodeURIComponent(query)}`,
      signal: controller.signal,
    })
    if (!response.ok) return new Response(JSON.stringify({ error: 'Public facility provider unavailable.' }), { status: 503 })
    const data = await response.json()
    if (!Array.isArray(data?.elements)) return new Response(JSON.stringify({ error: 'Invalid provider response.' }), { status: 502 })
    return new Response(JSON.stringify({ elements: data.elements.slice(0, 100) }), { headers: { 'Content-Type': 'application/json' } })
  } catch {
    return new Response(JSON.stringify({ error: 'Facility search timed out.' }), { status: 503 })
  } finally {
    clearTimeout(timeout)
  }
})
