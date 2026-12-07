export type Theme = 'dark' | 'light' | 'system'
export type Unit = 'celsius' | 'fahrenheit'
export interface City {
  name: string
  latitude: number
  longitude: number
  country?: string
  admin1?: string
  timezone?: string
}
export interface WeatherData {
  city: City
  temperature: number | null
  apparent: number | null
  humidity: number | null
  wind: number | null
  gust: number | null
  precipitation: number | null
  snowfall: number | null
  code: number
  hourly: { time: string; temperature: number | null }[]
  daily: { date: string; max: number | null; min: number | null; code: number; precip: number | null }[]
  fetchedAt: number
  cached: boolean
  demo: boolean
}
