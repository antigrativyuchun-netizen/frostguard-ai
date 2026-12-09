import { afterEach, describe, expect, it, vi } from 'vitest'
import { answerWeatherQuestion, completeLocalResponse, offlineAnswer, predefinedSafetyAnswer } from '../services/assistant.service'
import type { WeatherData } from '../types'

const weather: WeatherData = {
  city: { name: 'Tashkent', timezone: 'Asia/Tashkent', latitude: 41.3, longitude: 69.2 },
  temperature: -2,
  apparent: -5,
  humidity: 72,
  wind: 11,
  gust: 18,
  windDirection: 240,
  rain: 0,
  showers: 0,
  cloudCover: 30,
  isDay: 1,
  precipProbability: 20,
  sunrise: null,
  sunset: null,
  precipitation: 0,
  snowfall: 0,
  code: 2,
  hourly: [],
  daily: [
    { date: '2025-01-01', max: 1, min: -4, code: 2, precip: 0, precipProbability: 10, snowfall: 0, wind: 11, sunrise: null, sunset: null },
    { date: '2025-01-02', max: 3, min: -3, code: 71, precip: 2, precipProbability: 60, snowfall: 1, wind: 12, sunrise: null, sunset: null },
  ],
  fetchedAt: Date.parse('2025-01-01T10:00:00Z'),
  dataTimestamp: '2025-01-01T15:00',
  cached: false,
  demo: false,
}

afterEach(() => {
  localStorage.clear()
  vi.unstubAllGlobals()
})

describe('offline safety guide', () => {
  it('provides kit guidance', () => {
    expect(offlineAnswer('What should I include in a winter kit?')).toContain('emergency kit')
  })
  it('keeps predefined safety guidance separate from generative answers', () => {
    expect(predefinedSafetyAnswer('How should I prepare for a winter storm at home?'))
      .toContain('safe heat source')
    expect(predefinedSafetyAnswer('Explain how WebGPU works')).toBeNull()
  })

  describe('local assistant response validation', () => {
    it('accepts a complete response that ended normally', () => {
      expect(completeLocalResponse('Keep warm and check official forecasts.', 'stop'))
        .toBe('Keep warm and check official forecasts.')
    })

    it('rejects responses truncated by the model token limit', () => {
      expect(() => completeLocalResponse('Practice this plan with', 'length'))
        .toThrow('reached its response limit before finishing')
    })

    it('rejects incomplete or empty model responses', () => {
      expect(() => completeLocalResponse('Practice this plan with', 'stop'))
        .toThrow('appears incomplete')
      expect(() => completeLocalResponse('  ', 'stop'))
        .toThrow('returned no response')
    })
  })
  it('provides a safe fallback', () => {
    expect(offlineAnswer('unknown')).toContain('official weather updates')
  })

  it('answers current weather questions from the selected forecast without a model call', async () => {
    const response = await answerWeatherQuestion('What is the weather here?', weather)
    expect(response).toContain('Partly cloudy')
    expect(response).toContain('-2°C')
    expect(response).toContain('Open-Meteo')
  })

  it('uses the selected location forecast for tomorrow questions', async () => {
    const response = await answerWeatherQuestion('Will it snow tomorrow?', weather)
    expect(response).toContain('Tomorrow in Tashkent: Snow')
    expect(response).toContain('high 3°C and low -3°C')
  })

  it('does not answer weather questions with fabricated conditions when weather is missing', async () => {
    await expect(answerWeatherQuestion('What is the weather here?', null)).resolves.toContain('not available yet')
  })

  it('uses the selected location hourly forecast for tonight questions', async () => {
    const tonightWeather = {
      ...weather,
      fetchedAt: Date.now(),
      hourly: [
        { time: '2025-01-01T18:00', temperature: -3, apparent: -5, precipProbability: 20, precipitation: 0, snowfall: 0, wind: 5, code: 71 },
        { time: '2025-01-01T22:00', temperature: -5, apparent: -7, precipProbability: 30, precipitation: 0, snowfall: 0, wind: 6, code: 71 },
        { time: '2025-01-02T03:00', temperature: -7, apparent: -9, precipProbability: 40, precipitation: 0, snowfall: 0, wind: 8, code: 71 },
      ],
    }

    const response = await answerWeatherQuestion('What will the temperature be tonight?', tonightWeather)

    expect(response).toContain('Tonight in Tashkent')
    expect(response).toContain('-7°C to -3°C')
  })

  it('fetches live provider data for a named city instead of reusing the selected city', async () => {
    const forecast = {
      current: { time: '2025-01-01T10:00', temperature_2m: 4, apparent_temperature: 2, relative_humidity_2m: 60, precipitation: 0, rain: 0, snowfall: 0, weather_code: 3, wind_speed_10m: 10, wind_gusts_10m: 15, wind_direction_10m: 90, cloud_cover: 70, is_day: 1, surface_pressure: 1015 },
      hourly: { time: ['2025-01-01T10:00'], temperature_2m: [4], apparent_temperature: [2], precipitation_probability: [10], precipitation: [0], snowfall: [0], wind_speed_10m: [10], wind_direction_10m: [90], wind_gusts_10m: [15], weather_code: [3], uv_index: [1], visibility: [10000], is_day: [1] },
      daily: { time: ['2025-01-01'], weather_code: [3], temperature_2m_max: [6], temperature_2m_min: [2], precipitation_sum: [0], precipitation_probability_max: [10], snowfall_sum: [0], wind_speed_10m_max: [12], sunrise: [null], sunset: [null] },
      timezone: 'Europe/London',
      utc_offset_seconds: 0,
    }
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      return url.includes('geocoding-api.open-meteo.com')
        ? new Response(JSON.stringify({ results: [{ name: 'London', country: 'United Kingdom', latitude: 51.5074, longitude: -0.1278, timezone: 'Europe/London' }] }), { status: 200 })
        : new Response(JSON.stringify(forecast), { status: 200 })
    })
    vi.stubGlobal('fetch', fetchMock)

    const response = await answerWeatherQuestion('What is the weather in London?', weather)

    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(response).toContain('Open-Meteo forecast for London')
    expect(response).toContain('4°C')
  })
})
