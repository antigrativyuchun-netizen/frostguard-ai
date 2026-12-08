import type { City, WeatherData } from '../types'

const CACHE_KEY = 'frostguard.weather.v1'
const CACHE_PREFIX = 'frostguard.weather.v2'
export const DEFAULT_CITY: City = { name: 'Tashkent', admin1: 'Tashkent', country: 'Uzbekistan', latitude: 41.2995, longitude: 69.2401, timezone: 'Asia/Tashkent' }

export function weatherCodeDescription(code: number) {
  if (code === 0) return 'Clear sky'
  if (code === 1) return 'Mainly clear'
  if (code === 2) return 'Partly cloudy'
  if (code === 3) return 'Overcast'
  if (code === 45 || code === 48) return 'Fog'
  if ([56, 57].includes(code)) return 'Freezing drizzle'
  if ([51, 53, 55].includes(code)) return 'Drizzle'
  if ([66, 67].includes(code)) return 'Freezing rain'
  if ([61, 63, 65].includes(code)) return 'Rain'
  if (code === 77) return 'Snow grains'
  if ([71, 73, 75].includes(code)) return 'Snow'
  if ([80, 81, 82].includes(code)) return 'Rain showers'
  if ([85, 86].includes(code)) return 'Snow showers'
  if ([95, 96, 97, 99].includes(code)) return 'Thunderstorm'
  return 'Unknown conditions'
}

function cacheKey(city: City) {
  return `${CACHE_PREFIX}.${city.latitude.toFixed(3)}_${city.longitude.toFixed(3)}`
}

export async function searchCities(query: string, signal?: AbortSignal): Promise<City[]> {
  if (!query.trim()) return []
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=15&language=en&format=json`
  const res = await fetch(url, { signal })
  if (!res.ok) throw new Error('City search is currently unavailable')
  const data = await res.json()
  if (!Array.isArray(data?.results)) return []
  return data.results
    .filter((r: any) => typeof r?.name === 'string' && Number.isFinite(r?.latitude) && Number.isFinite(r?.longitude))
    .map((r: any) => ({ name: r.name, latitude: r.latitude, longitude: r.longitude, country: r.country, admin1: r.admin1, district: r.admin2 ?? r.admin3, timezone: r.timezone }))
}

export async function fetchWeather(city: City, signal?: AbortSignal): Promise<WeatherData> {
  const params = new URLSearchParams({
    latitude: String(city.latitude), longitude: String(city.longitude),
    current: 'temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,rain,showers,snowfall,weather_code,wind_speed_10m,wind_gusts_10m,wind_direction_10m,cloud_cover,is_day,surface_pressure',
    hourly: 'temperature_2m,apparent_temperature,precipitation_probability,precipitation,rain,showers,snowfall,wind_speed_10m,wind_direction_10m,wind_gusts_10m,weather_code,uv_index,visibility,is_day',
    daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,snowfall_sum,wind_speed_10m_max,sunrise,sunset',
    timezone: 'auto', forecast_days: '10',
  })
  const res = await fetch(`https://api.open-meteo.com/v1/forecast?${params}`, { signal })
  if (!res.ok) throw new Error('Weather service is currently unavailable')
  const d = await res.json()
  if (!d || typeof d !== 'object') throw new Error('Weather service returned invalid data')
  if (!d.current || typeof d.current !== 'object') throw new Error('Weather service returned no current conditions')
  const hourlyTimes: string[] = d.hourly?.time ?? []
  const currentTime = typeof d.current.time === 'string' ? d.current.time : null
  let currentHour = 0
  if (currentTime) {
    let latestEligible = -1
    hourlyTimes.forEach((time, index) => {
      if (time <= currentTime) latestEligible = index
    })
    if (latestEligible >= 0) currentHour = latestEligible
  }
  const weatherCity = { ...city, timezone: d.timezone ?? city.timezone }
  const weather: WeatherData = {
    city: weatherCity, temperature: d.current?.temperature_2m ?? null, apparent: d.current?.apparent_temperature ?? null,
    precipProbability: d.hourly?.precipitation_probability?.[currentHour] ?? null,
    sunrise: d.daily?.sunrise?.[0] ?? null,
    sunset: d.daily?.sunset?.[0] ?? null,
    humidity: d.current?.relative_humidity_2m ?? null, wind: d.current?.wind_speed_10m ?? null,
    gust: d.current?.wind_gusts_10m ?? null, precipitation: d.current?.precipitation ?? null,
    windDirection: d.current?.wind_direction_10m ?? null,
    rain: d.current?.rain ?? null,
    showers: d.current?.showers ?? null,
    cloudCover: d.current?.cloud_cover ?? null,
    isDay: d.current?.is_day ?? null,
    pressure: d.current?.surface_pressure ?? null,
    visibility: d.hourly?.visibility?.[currentHour] ?? null,
    uvIndex: d.hourly?.uv_index?.[currentHour] ?? null,
    snowfall: d.current?.snowfall ?? null, code: d.current?.weather_code ?? 0,
    hourly: hourlyTimes.map((time: string, i: number) => ({
      time,
      temperature: d.hourly.temperature_2m?.[i] ?? null,
      apparent: d.hourly.apparent_temperature?.[i] ?? null,
      precipProbability: d.hourly.precipitation_probability?.[i] ?? null,
      precipitation: d.hourly.precipitation?.[i] ?? null,
      rain: d.hourly.rain?.[i] ?? null,
      showers: d.hourly.showers?.[i] ?? null,
      snowfall: d.hourly.snowfall?.[i] ?? null,
      wind: d.hourly.wind_speed_10m?.[i] ?? null,
      windDirection: d.hourly.wind_direction_10m?.[i] ?? null,
      gust: d.hourly.wind_gusts_10m?.[i] ?? null,
      uvIndex: d.hourly.uv_index?.[i] ?? null,
      visibility: d.hourly.visibility?.[i] ?? null,
      isDay: d.hourly.is_day?.[i] ?? null,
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
    fetchedAt: Date.now(),
    dataTimestamp: d.current?.time ?? null,
    timezoneOffsetSeconds: d.utc_offset_seconds ?? 0,
    elevation: d.elevation ?? null,
    providerLatitude: d.latitude ?? null,
    providerLongitude: d.longitude ?? null,
    cached: false,
    demo: false,
  }
  localStorage.setItem(cacheKey(weatherCity), JSON.stringify(weather))
  localStorage.setItem(CACHE_KEY, JSON.stringify(weather))
  return weather
}

export function getCachedWeather(city?: City): WeatherData | null {
  try {
    const value = city
      ? localStorage.getItem(cacheKey(city)) ?? localStorage.getItem(CACHE_KEY)
      : localStorage.getItem(CACHE_KEY)
    if (!value) return null
    const cached = JSON.parse(value) as WeatherData
    if (city && (Math.abs(cached.city.latitude - city.latitude) > 0.001 || Math.abs(cached.city.longitude - city.longitude) > 0.001)) return null
    return { ...cached, cached: true, demo: false }
  } catch { return null }
}
