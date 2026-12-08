import type { City, WeatherData } from '../types'

export type OfficialWeatherAlert = {
  id: string
  title: string
  authority: string
  area: string
  severity: string
  issuedAt: string | null
  updatedAt: string | null
  sourceUrl: string
  instructions: string
}

export type WeatherAdvisory = {
  id: string
  title: string
  severity: 'info' | 'watch' | 'warning'
  location: string
  details: string
  factors: string[]
  sourceLabel: 'FrostGuard advisory'
}

const alertCache = new Map<string, { expiresAt: number; alerts: OfficialWeatherAlert[]; status: 'live' | 'unavailable' }>()

function normalize(value: string) {
  const normalized = value.toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/қ/g, 'к')
    .replace(/ғ/g, 'г')
    .replace(/ў/g, 'у')
    .replace(/ҳ/g, 'х')
    .replace(/[^a-zа-я0-9]+/gi, ' ')
    .trim()
  return normalized
    .replace(/самаркандская|самарканд/gi, 'samarkand')
    .replace(/бухарская|бухара|бухар/gi, 'bukhara')
    .replace(/ташкентская|ташкент/gi, 'tashkent')
    .replace(/\b(samarqand|samarkand|semerkand)\b/gi, 'samarkand')
    .replace(/\b(buxoro|bukhara)\b/gi, 'bukhara')
    .replace(/\b(toshkent|tashkent)\b/gi, 'tashkent')
    .replace(/\b(andijon|andijan)\b/gi, 'andijan')
    .replace(/\b(fargona|fergana)\b/gi, 'fergana')
    .replace(/\b(namangan)\b/gi, 'namangan')
    .replace(/\b(navoiy|navoi)\b/gi, 'navoi')
    .replace(/\b(qashqadaryo|kashkadarya)\b/gi, 'qashqadaryo')
    .replace(/\b(surxondaryo|surkhandarya)\b/gi, 'surxondarya')
    .replace(/\b(sirdaryo|syrdarya)\b/gi, 'syrdarya')
    .replace(/\b(xorazm|khorezm)\b/gi, 'khorezm')
}

function warningMatchesLocation(area: string, city: City) {
  const areaNormalized = normalize(area).replace(/ (oblasti|oblast|область|region|province|district).*$/u, '').replace(/ (предгорные|горные).*$/u, '')
  const locationNames = normalize([city.admin1, city.name, city.district].filter((value): value is string => Boolean(value)).join(' '))
  const aliasGroups: string[][] = [
    ['samarkand', 'samarqand', 'самарканд'],
    ['tashkent', 'toshkent', 'ташкент'],
    ['bukhara', 'buxoro', 'бухара'],
    ['andijan', 'andijon', 'андижан'],
    ['fergana', 'fargona', 'фергана'],
    ['jizzakh', 'jizzax', 'джизак'],
    ['namangan', 'наманган'],
    ['navoi', 'navoiy', 'навоий'],
    ['qashqadaryo', 'kashkadarya', 'кашкадарья'],
    ['surxondaryo', 'surkhandarya', 'сурхандарья'],
    ['sirdaryo', 'syrdarya', 'сырдарья'],
    ['khorezm', 'xorazm', 'хорезм'],
  ]
  return aliasGroups.some(group => group.some(alias => locationNames.includes(alias) && areaNormalized.includes(alias)))
}

export async function fetchOfficialUzbekistanAlerts(city: City, signal?: AbortSignal): Promise<{ status: 'live' | 'unavailable'; alerts: OfficialWeatherAlert[] }> {
  if (!/uzbekistan|uzbek|узбе/i.test(city.country ?? '') && !/tashkent|samarkand|samarqand|bukhara|buxoro|andijan|andijon|fergana|fargona|jizzakh|namangan|navoi|navoiy|qashqadaryo|surxondaryo|sirdaryo|xorazm|qoraqalpog/i.test(city.admin1 ?? city.name)) {
    return { status: 'live', alerts: [] }
  }
  const key = 'uzbekistan-uhydromet'
  const cached = alertCache.get(key)
  if (cached && cached.expiresAt > Date.now()) {
    return {
      status: cached.status,
      alerts: cached.alerts.filter(alert => warningMatchesLocation(alert.area, city)),
    }
  }
  try {
    const params = new URLSearchParams({
      country: city.country ?? '',
      admin1: city.admin1 ?? '',
      district: city.district ?? '',
      name: city.name,
    })
    const response = await fetch(`/api/official-alerts?${params}`, { signal })
    if (!response.ok) throw new Error('Official alert feed unavailable')
    const data = await response.json() as { status: 'live' | 'unavailable'; alerts: OfficialWeatherAlert[] }
    if (data.status === 'unavailable') throw new Error('Official alert feed unavailable')
    const alerts = Array.isArray(data.alerts) ? data.alerts : []
    alertCache.set(key, { expiresAt: Date.now() + 5 * 60_000, alerts, status: 'live' })
    return { status: 'live', alerts: alerts.filter(alert => warningMatchesLocation(alert.area, city)) }
  } catch {
    alertCache.set(key, { expiresAt: Date.now() + 60_000, alerts: [], status: 'unavailable' })
    return { status: 'unavailable', alerts: [] }
  }
}

export function generateWeatherAdvisories(weather: WeatherData | null): WeatherAdvisory[] {
  if (!weather) return []
  if (weather.cached || (weather.fetchedAt && Date.now() - weather.fetchedAt > 60 * 60_000)) return []
  const advisories: WeatherAdvisory[] = []
  const location = weather.city.name
  const code = weather.code
  if (weather.rain != null && weather.rain >= 7 || code >= 61 && code <= 67 || code >= 80 && code <= 82) {
    advisories.push({
      id: `rain-${location}-${weather.dataTimestamp ?? weather.fetchedAt}`,
      title: weather.rain != null && weather.rain >= 7 ? 'Heavy rainfall advisory' : 'Rainfall advisory',
      severity: weather.rain != null && weather.rain >= 7 ? 'warning' : 'watch',
      location,
      details: 'FrostGuard advisory — based on forecast data, not an official emergency warning.',
      factors: [`Rain: ${weather.rain ?? 'unavailable'} mm`, `Weather code: ${code}`],
      sourceLabel: 'FrostGuard advisory',
    })
  }
  if (weather.snowfall != null && weather.snowfall > 0 || code >= 71 && code <= 77 || code === 85 || code === 86) {
    advisories.push({
      id: `snow-${location}-${weather.dataTimestamp ?? weather.fetchedAt}`,
      title: weather.snowfall != null && weather.snowfall >= 5 ? 'Heavy snowfall advisory' : 'Snowfall advisory',
      severity: weather.snowfall != null && weather.snowfall >= 5 ? 'warning' : 'watch',
      location,
      details: 'FrostGuard advisory — based on forecast data, not an official emergency warning.',
      factors: [`Snowfall: ${weather.snowfall ?? 'unavailable'} cm`, `Weather code: ${code}`],
      sourceLabel: 'FrostGuard advisory',
    })
  }
  if ([66, 67, 56, 57].includes(code)) {
    advisories.push({
      id: `freezing-rain-${location}-${weather.dataTimestamp ?? weather.fetchedAt}`,
      title: 'Freezing rain advisory',
      severity: 'warning',
      location,
      details: 'FrostGuard advisory — based on forecast data, not an official emergency warning.',
      factors: [`Freezing precipitation weather code: ${code}`],
      sourceLabel: 'FrostGuard advisory',
    })
  }
  if (weather.wind != null && weather.wind >= 40 || weather.gust != null && weather.gust >= 55) {
    advisories.push({
      id: `wind-${location}-${weather.dataTimestamp ?? weather.fetchedAt}`,
      title: 'Strong wind advisory',
      severity: 'warning',
      location,
      details: 'FrostGuard advisory — based on forecast data, not an official emergency warning.',
      factors: [`Wind: ${weather.wind ?? 'unavailable'} km/h`, `Gusts: ${weather.gust ?? 'unavailable'} km/h`],
      sourceLabel: 'FrostGuard advisory',
    })
  }
  if (weather.temperature != null && weather.temperature <= -5) {
    advisories.push({
      id: `cold-${location}-${weather.dataTimestamp ?? weather.fetchedAt}`,
      title: 'Freezing conditions advisory',
      severity: weather.temperature <= -15 ? 'warning' : 'watch',
      location,
      details: 'FrostGuard advisory — based on forecast data, not an official emergency warning.',
      factors: [`Temperature: ${weather.temperature} °C`, `Feels like: ${weather.apparent ?? 'unavailable'} °C`],
      sourceLabel: 'FrostGuard advisory',
    })
  }
  if ([45, 48].includes(code) || weather.visibility != null && weather.visibility < 1000) {
    advisories.push({
      id: `fog-${location}-${weather.dataTimestamp ?? weather.fetchedAt}`,
      title: 'Reduced visibility advisory',
      severity: 'watch',
      location,
      details: 'FrostGuard advisory — based on forecast data, not an official emergency warning.',
      factors: [`Weather code: ${code}`, `Visibility: ${weather.visibility == null ? 'unavailable' : `${(weather.visibility / 1000).toFixed(1)} km`}`],
      sourceLabel: 'FrostGuard advisory',
    })
  }
  return advisories
}
