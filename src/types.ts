export type Theme = 'dark' | 'light' | 'system'
export type Unit = 'celsius' | 'fahrenheit'
export interface City {
  name: string
  latitude: number
  longitude: number
  country?: string
  admin1?: string
  district?: string
  timezone?: string
}
export interface WeatherData {
  city: City
  temperature: number | null
  apparent: number | null
  humidity: number | null
  wind: number | null
  gust: number | null
  windDirection: number | null
  rain: number | null
  showers: number | null
  cloudCover: number | null
  isDay: number | null
  precipProbability: number | null
  sunrise: string | null
  sunset: string | null
  precipitation: number | null
  snowfall: number | null
  code: number
  hourly: {
    time: string
    temperature: number | null
    apparent: number | null
    precipProbability: number | null
    precipitation?: number | null
    rain?: number | null
    showers?: number | null
    snowfall: number | null
    wind: number | null
    windDirection?: number | null
    gust?: number | null
    uvIndex?: number | null
    visibility?: number | null
    isDay?: number | null
    code: number
  }[]
  daily: { date: string; max: number | null; min: number | null; code: number; precip: number | null; precipProbability: number | null; snowfall: number | null; wind: number | null; sunrise: string | null; sunset: string | null }[]
  fetchedAt: number
  dataTimestamp?: string | null
  timezoneOffsetSeconds?: number
  elevation?: number | null
  providerLatitude?: number | null
  providerLongitude?: number | null
  pressure?: number | null
  visibility?: number | null
  uvIndex?: number | null
  cached: boolean
  demo: boolean
}
