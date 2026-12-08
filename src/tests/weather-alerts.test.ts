import { describe, expect, it } from 'vitest'
import { generateWeatherAdvisories } from '../services/weather-alerts.service'
import type { WeatherData } from '../types'

function weather(overrides: Partial<WeatherData>): WeatherData {
  return {
    city: { name: 'Urgut', admin1: 'Samarkand Region', country: 'Uzbekistan', latitude: 39.405, longitude: 67.243, timezone: 'Asia/Tashkent' },
    temperature: 2,
    apparent: 0,
    humidity: 80,
    wind: 10,
    gust: 15,
    windDirection: 180,
    rain: 0,
    showers: 0,
    cloudCover: 80,
    isDay: 1,
    precipProbability: 20,
    sunrise: null,
    sunset: null,
    precipitation: 0,
    snowfall: 0,
    code: 3,
    hourly: [],
    daily: [],
    fetchedAt: Date.now(),
    dataTimestamp: '2026-12-08T12:00',
    cached: false,
    demo: false,
    ...overrides,
  }
}

describe('FrostGuard weather advisories', () => {
  it('distinguishes rain, snow, freezing rain and strong wind', () => {
    expect(generateWeatherAdvisories(weather({ rain: 8, code: 65 })).some(advisory => advisory.title === 'Heavy rainfall advisory')).toBe(true)
    expect(generateWeatherAdvisories(weather({ snowfall: 6, code: 75 })).some(advisory => advisory.title === 'Heavy snowfall advisory')).toBe(true)
    expect(generateWeatherAdvisories(weather({ code: 66 })).some(advisory => advisory.title === 'Freezing rain advisory')).toBe(true)
    expect(generateWeatherAdvisories(weather({ wind: 45, gust: 60 })).some(advisory => advisory.title === 'Strong wind advisory')).toBe(true)
  })

  it('does not generate advisories from stale or missing data', () => {
    expect(generateWeatherAdvisories(weather({ cached: true }))).toEqual([])
    expect(generateWeatherAdvisories(weather({ fetchedAt: Date.now() - 2 * 60 * 60_000 }))).toEqual([])
  })

  it('labels generated advisories transparently', () => {
    const [advisory] = generateWeatherAdvisories(weather({ temperature: -10 }))
    expect(advisory?.title).toContain('Freezing')
    expect(advisory?.details).toContain('not an official emergency warning')
  })
})
