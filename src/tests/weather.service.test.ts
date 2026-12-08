import { afterEach, describe, expect, it, vi } from 'vitest'
import { DEFAULT_CITY, fetchWeather, getCachedWeather, weatherCodeDescription } from '../services/weather.service'

const forecast = {
  current: {
    time: '2025-01-01T10:00',
    temperature_2m: -2,
    apparent_temperature: -5,
    relative_humidity_2m: 70,
    precipitation: 0,
    rain: 0,
    showers: 0,
    snowfall: 0,
    weather_code: 71,
    wind_speed_10m: 10,
    wind_gusts_10m: 17,
    wind_direction_10m: 230,
    cloud_cover: 80,
    is_day: 1,
    surface_pressure: 1014,
  },
  hourly: {
    time: ['2025-01-01T10:00', '2025-01-01T11:00'],
    temperature_2m: [-2, -1],
    apparent_temperature: [-5, -4],
    precipitation_probability: [60, 70],
    precipitation: [0.2, 0.4],
    snowfall: [0.1, 0.2],
    wind_speed_10m: [10, 12],
    wind_direction_10m: [230, 240],
    wind_gusts_10m: [17, 18],
    weather_code: [71, 73],
    uv_index: [0, 1],
    visibility: [6000, 5000],
    is_day: [1, 1],
  },
  daily: {
    time: ['2025-01-01', '2025-01-02'],
    weather_code: [71, 73],
    temperature_2m_max: [-1, 1],
    temperature_2m_min: [-6, -4],
    precipitation_sum: [2, 3],
    precipitation_probability_max: [70, 80],
    snowfall_sum: [1, 2],
    wind_speed_10m_max: [20, 25],
    sunrise: ['2025-01-01T07:00', '2025-01-02T07:00'],
    sunset: ['2025-01-01T17:00', '2025-01-02T17:00'],
  },
  timezone: 'Asia/Tashkent',
  utc_offset_seconds: 18000,
  latitude: 41.300,
  longitude: 69.240,
  elevation: 447,
}

afterEach(() => {
  localStorage.clear()
  vi.unstubAllGlobals()
})

describe('Open-Meteo weather service', () => {
  it.each([
    [0, 'Clear sky'], [45, 'Fog'], [56, 'Freezing drizzle'], [66, 'Freezing rain'],
    [77, 'Snow grains'], [85, 'Snow showers'], [97, 'Thunderstorm'], [999, 'Unknown conditions'],
  ])('maps weather code %s to %s', (code, description) => {
    expect(weatherCodeDescription(code as number)).toBe(description)
  })
  it('retains hourly and daily forecast data and keys cached results by location', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify(forecast), { status: 200 })))

    const weather = await fetchWeather(DEFAULT_CITY)

    expect(weather.city.timezone).toBe('Asia/Tashkent')
    expect(weather.dataTimestamp).toBe('2025-01-01T10:00')
    expect(weather.precipProbability).toBe(60)
    expect(weather.hourly).toHaveLength(2)
    expect(weather.hourly[1]).toMatchObject({ precipitation: 0.4, windDirection: 240, gust: 18, uvIndex: 1 })
    expect(weather).toMatchObject({ elevation: 447, providerLatitude: 41.300, providerLongitude: 69.240 })
    expect(weather.daily[0]).toMatchObject({ precip: 2, precipProbability: 70 })
    expect(getCachedWeather(DEFAULT_CITY)).toMatchObject({ cached: true, city: { name: 'Tashkent' } })
    expect(getCachedWeather({ ...DEFAULT_CITY, latitude: 40 })).toBeNull()
  })

  it('surfaces provider failures instead of returning demo weather', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('', { status: 503 })))
    await expect(fetchWeather(DEFAULT_CITY)).rejects.toThrow('Weather service is currently unavailable')
  })
})
