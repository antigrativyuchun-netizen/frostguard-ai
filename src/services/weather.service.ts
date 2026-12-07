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
    current: 'temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,rain,snowfall,weather_code,wind_speed_10m,wind_gusts_10m,wind_direction_10m,cloud_cover,is_day',
    hourly: 'temperature_2m,apparent_temperature,precipitation_probability,snowfall,wind_speed_10m,weather_code',
    daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,snowfall_sum,wind_speed_10m_max,sunrise,sunset',
    timezone: 'auto', forecast_days: '7',
  })
  const res = await fetch(`https://api.open-meteo.com/v1/forecast?${params}`, { signal })
  if (!res.ok) throw new Error('Weather service is currently unavailable')
  const d = await res.json()
  const weather: WeatherData = {
    city, temperature: d.current?.temperature_2m ?? null, apparent: d.current?.apparent_temperature ?? null,
    precipProbability: d.current?.precipitation_probability ?? null,
    sunrise: d.daily?.sunrise?.[0] ?? null,
    sunset: d.daily?.sunset?.[0] ?? null,
    humidity: d.current?.relative_humidity_2m ?? null, wind: d.current?.wind_speed_10m ?? null,
    gust: d.current?.wind_gusts_10m ?? null, precipitation: d.current?.precipitation ?? null,
    windDirection: d.current?.wind_direction_10m ?? null,
    rain: d.current?.rain ?? null,
    cloudCover: d.current?.cloud_cover ?? null,
    isDay: d.current?.is_day ?? null,
    snowfall: d.current?.snowfall ?? null, code: d.current?.weather_code ?? 0,
    hourly: (d.hourly?.time ?? []).slice(0, 24).map((time: string, i: number) => ({
      time,
      temperature: d.hourly.temperature_2m?.[i] ?? null,
      apparent: d.hourly.apparent_temperature?.[i] ?? null,
      precipProbability: d.hourly.precipitation_probability?.[i] ?? null,
      snowfall: d.hourly.snowfall?.[i] ?? null,
      wind: d.hourly.wind_speed_10m?.[i] ?? null,
      code: d.hourly.weather_code?.[i] ?? 0,
    })),
    daily: (d.daily?.time ?? []).map((date: string, i: number) => ({
      date,
      max: d.daily.temperature_2m_max?.[i] ?? null,
      min: d.daily.temperature_2m_min?.[i] ?? null,
      code: d.daily.weather_code?.[i] ?? 0,
      precip: d.daily.precipitation_sum?.[i] ?? null,
      precipProbability: d.daily.precipitation_probability_max?.[i] ?? null,
      snowfall: d.daily.snowfall_sum?.[i] ?? null,
      wind: d.daily.wind_speed_10m_max?.[i] ?? null,
      sunrise: d.daily.sunrise?.[i] ?? null,
      sunset: d.daily.sunset?.[i] ?? null,
    })),
    fetchedAt: Date.now(), cached: false, demo: false,
  }
  localStorage.setItem(CACHE_KEY, JSON.stringify(weather))
  return weather
}

export function getCachedWeather(): WeatherData | null {
  try {
    const value = localStorage.getItem(CACHE_KEY)
    if (!value) return null
    return { ...JSON.parse(value), cached: true, demo: false }
  } catch { return null }
}
