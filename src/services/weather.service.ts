import type { City, WeatherData } from '../types'

const CACHE_KEY = 'frostguard.weather.v1'
export const DEFAULT_CITY: City = { name: 'Tashkent', admin1: 'Tashkent', country: 'Uzbekistan', latitude: 41.2995, longitude: 69.2401, timezone: 'Asia/Tashkent' }

export async function searchCities(query: string, signal?: AbortSignal): Promise<City[]> {
  if (!query.trim()) return []
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=8&language=en&format=json`
  const res = await fetch(url, { signal })
  if (!res.ok) throw new Error('City search is currently unavailable')
  const data = await res.json()
  if (!Array.isArray(data?.results)) return []
  return data.results
    .filter((r: any) => typeof r?.name === 'string' && Number.isFinite(r?.latitude) && Number.isFinite(r?.longitude))
    .map((r: any) => ({ name: r.name, latitude: r.latitude, longitude: r.longitude, country: r.country, admin1: r.admin1, timezone: r.timezone }))
}

export async function fetchWeather(city: City, signal?: AbortSignal): Promise<WeatherData> {
  const params = new URLSearchParams({
    latitude: String(city.latitude), longitude: String(city.longitude),
    current: 'temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,snowfall,weather_code,wind_speed_10m,wind_gusts_10m',
    hourly: 'temperature_2m', daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum',
    timezone: 'auto', forecast_days: '7',
  })
  const res = await fetch(`https://api.open-meteo.com/v1/forecast?${params}`, { signal })
  if (!res.ok) throw new Error('Weather service is currently unavailable')
  const d = await res.json()
  const weather: WeatherData = {
    city, temperature: d.current?.temperature_2m ?? null, apparent: d.current?.apparent_temperature ?? null,
    humidity: d.current?.relative_humidity_2m ?? null, wind: d.current?.wind_speed_10m ?? null,
    gust: d.current?.wind_gusts_10m ?? null, precipitation: d.current?.precipitation ?? null,
    snowfall: d.current?.snowfall ?? null, code: d.current?.weather_code ?? 0,
    hourly: (d.hourly?.time ?? []).slice(0, 24).map((time: string, i: number) => ({ time, temperature: d.hourly.temperature_2m[i] ?? null })),
    daily: (d.daily?.time ?? []).map((date: string, i: number) => ({ date, max: d.daily.temperature_2m_max[i] ?? null, min: d.daily.temperature_2m_min[i] ?? null, code: d.daily.weather_code[i] ?? 0, precip: d.daily.precipitation_sum[i] ?? null })),
    fetchedAt: Date.now(), cached: false, demo: false,
  }
  localStorage.setItem(CACHE_KEY, JSON.stringify(weather))
  return weather
}

export function getCachedWeather(): WeatherData | null {
  try {
    const value = localStorage.getItem(CACHE_KEY)
    if (!value) return null
    return { ...JSON.parse(value), cached: true }
  } catch { return null }
}
