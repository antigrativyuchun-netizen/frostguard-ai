import type { WeatherData } from '../types'
import { fetchWeather, searchCities, weatherCodeDescription } from './weather.service'
import { assessWinterRisk } from '../utils/risk-engine'
import type { WebWorkerMLCEngine } from '@mlc-ai/web-llm'

export type ChatMessage = { role: 'user' | 'assistant'; content: string }
export const LOCAL_MODEL_ID = 'Qwen2.5-0.5B-Instruct-q4f16_1-MLC'
const LOCAL_RESPONSE_MAX_TOKENS = 320

const answers: [RegExp, string][] = [
  [/emergency|life.?threat|unconscious|can't breathe|chest pain/i, 'If this is a life-threatening emergency, contact official local emergency services now. This assistant cannot dispatch help or provide rescue confirmation.'],
  [/kit|include|supplies/i, 'Build an emergency kit with drinking water, shelf-stable food, warm clothing, blankets, a flashlight, batteries, a phone charger, medication, and copies of essential documents. Check and refresh it regularly.'],
  [/home|freezing|storm/i, 'Insulate exposed pipes, keep indoor temperatures safe, test your smoke and carbon-monoxide alarms, and maintain a safe heat source. Never operate grills or engines indoors.'],
  [/travel|road|vehicle/i, 'Check official forecasts and road notices, avoid unnecessary travel, tell someone your route, and carry a winter kit with blankets, food, water, traction aids, and a charged phone.'],
  [/vulnerable|family|neighbor/i, 'Arrange regular check-ins, confirm medication and heating needs, and agree on a safe place or support plan for severe weather. Respect individual preferences and avoid exposing anyone to risk.'],
]
export function offlineAnswer(question: string) {
  return predefinedSafetyAnswer(question)
    ?? 'Prepare in advance: monitor official weather updates, dress in warm layers, keep charged devices and essential supplies ready, and avoid unnecessary travel when conditions are hazardous.'
}

export function predefinedSafetyAnswer(question: string): string | null {
  return answers.find(([pattern]) => pattern.test(question))?.[1] ?? null
}

let localEngine: WebWorkerMLCEngine | null = null
let localEnginePromise: Promise<WebWorkerMLCEngine> | null = null

export function isLocalAssistantReady() {
  return localEngine !== null
}

export function completeLocalResponse(content: unknown, finishReason: string | null | undefined) {
  if (finishReason === 'length') {
    throw new Error('The local model reached its response limit before finishing. The predefined Safety Guide is available instead.')
  }
  if (finishReason === 'abort') {
    throw new Error('The local model response was interrupted. The predefined Safety Guide is available instead.')
  }
  if (finishReason && finishReason !== 'stop') {
    throw new Error(`The local model ended with unsupported reason "${finishReason}". The predefined Safety Guide is available instead.`)
  }
  if (typeof content !== 'string' || !content.trim()) {
    throw new Error('The local model returned no response.')
  }

  const answer = content.trim()
  if (!/[.!?]["'”’)\]]*$/.test(answer)) {
    throw new Error('The local model response appears incomplete. The predefined Safety Guide is available instead.')
  }
  return answer
}

export async function initializeLocalAssistant(onProgress: (progress: number, text: string) => void) {
  if (localEngine) return localEngine
  if (localEnginePromise) return localEnginePromise
  if (typeof Worker === 'undefined' || !('gpu' in navigator)) {
    throw new Error('This browser does not support WebGPU. The predefined Safety Guide remains available.')
  }

  const worker = new Worker(new URL('../workers/webllm.worker.ts', import.meta.url), { type: 'module', name: 'frostguard-local-assistant' })
  localEnginePromise = import('@mlc-ai/web-llm')
    .then(({ CreateWebWorkerMLCEngine }) => CreateWebWorkerMLCEngine(
      worker,
      LOCAL_MODEL_ID,
      { initProgressCallback: report => onProgress(report.progress, report.text) },
    ))
    .then(engine => {
      localEngine = engine
      return engine
    })
    .catch(error => {
      worker.terminate()
      localEnginePromise = null
      throw error
    })
  return localEnginePromise
}

export async function askLocalAssistant(messages: ChatMessage[]) {
  const engine = localEngine
  if (!engine) throw new Error('The local model is not ready.')
  const response = await engine.chat.completions.create({
    messages: [
      {
        role: 'system',
        content: 'You are an educational winter preparedness guide, not an emergency service. Answer only what the user asked, in at most 3 short bullets and about 80 words unless they request a specific number of items; if they do, provide exactly that number. Use conservative, practical, non-alarmist guidance. Do not invent current weather, official warnings, events, or guarantees. For weather, use only facts explicitly provided in the user message; if data is absent, say so and refer to an official local forecast. For a life-threatening emergency, direct the user to official local emergency services. Finish every sentence and stop without adding unrelated advice.',
      },
      ...messages.slice(-8),
    ],
    temperature: 0.2,
    max_tokens: LOCAL_RESPONSE_MAX_TOKENS,
  })
  const choice = response.choices[0]
  return completeLocalResponse(choice?.message.content, choice?.finish_reason)
}

export async function answerWeatherQuestion(question: string, currentWeather: WeatherData | null): Promise<string | null> {
  if (/\b(current|my|today'?s)?\s*winter risk\b|\brisk level\b/i.test(question)) {
    if (!currentWeather) return 'Current winter risk is unavailable until weather data is loaded for your selected location.'
    const risk = assessWinterRisk(currentWeather)
    return `Current educational winter risk for ${currentWeather.city.name}: ${risk.level} (${risk.score}/10). ${risk.factors.join('. ')}. This is not an official alert or safety guarantee.`
  }
  if (!/\b(weather|temperature|forecast|wind|snow|rain|precipitation|uv|visibility|conditions?)\b/i.test(question)) return null

  const placeMatch = question.match(/\b(?:in|for|at)\s+([A-Za-z][A-Za-z .'-]{1,60}?)(?=\s+(?:today|tonight|tomorrow|this week|next week)\b|[?!.,]|$)/i)
  let weather = currentWeather
  let place = currentWeather?.city.name ?? ''
  const requestedPlace = placeMatch?.[1]?.trim()
  if (requestedPlace && !/^(my location|my area|here|current location|current city|(?:the )?(?:today|tonight|tomorrow|this week|next week|weekend))$/i.test(requestedPlace)) {
    try {
      const matches = await searchCities(requestedPlace)
      const city = matches.find(match => match.name.toLowerCase() === requestedPlace.toLowerCase())
      if (!city && matches.length > 1) {
        return `I found several places matching “${requestedPlace}”: ${matches.slice(0, 4).map(match => `${match.name}${match.admin1 ? `, ${match.admin1}` : ''}${match.country ? `, ${match.country}` : ''}`).join('; ')}. Please include the country or region.`
      }
      const selectedCity = city ?? matches[0]
      if (!selectedCity) return `I couldn't find “${requestedPlace}” in the weather location service. Try a city and country name.`
      weather = await fetchWeather(selectedCity)
      place = selectedCity.name
    } catch {
      return `I couldn't retrieve current forecast data for ${requestedPlace}. Check your connection or use an official local weather source.`
    }
  }

  if (!weather) return 'Weather data is not available yet. Select a location or check your connection, then try again.'
  const freshness = weather.cached ? ' Cached data is being shown.' : ''
  const source = ` Open-Meteo forecast for ${place}${weather.city.timezone ? ` (${weather.city.timezone})` : ''}; not an official alert.`
  const date = question.match(/\b(tomorrow|tonight|today|this week|next week|7.day)\b/i)?.[1]?.toLowerCase()

  if (date === 'tonight') {
    const today = weather.dataTimestamp?.slice(0, 10) ?? weather.hourly[0]?.time.slice(0, 10)
    const tomorrow = today ? new Date(`${today}T12:00:00Z`) : null
    tomorrow?.setUTCDate(tomorrow.getUTCDate() + 1)
    const tomorrowDate = tomorrow?.toISOString().slice(0, 10)
    const tonight = weather.hourly.filter(hour => {
      const datePart = hour.time.slice(0, 10)
      const hourOfDay = Number(hour.time.slice(11, 13))
      return (datePart === today && hourOfDay >= 18) || (datePart === tomorrowDate && hourOfDay < 6)
    })
    const temperatures = tonight.flatMap(hour => hour.temperature == null ? [] : [hour.temperature])
    if (temperatures.length === 0) return `Tonight's hourly forecast is unavailable for ${place}.${source}${freshness}`
    const low = Math.min(...temperatures)
    const high = Math.max(...temperatures)
    const conditions = [...new Set(tonight.map(hour => weatherCodeDescription(hour.code)))].join(' and ')
    return `Tonight in ${place}: ${conditions.toLowerCase()}, forecast temperatures ${low}°C to ${high}°C.${source}${freshness}`
  }
  if (date === 'tomorrow') {
    const tomorrow = weather.daily[1]
    if (!tomorrow) return `A tomorrow forecast is unavailable for ${place}.${source}`
    return `Tomorrow in ${place}: ${weatherCodeDescription(tomorrow.code)}, high ${tomorrow.max ?? 'unavailable'}°C and low ${tomorrow.min ?? 'unavailable'}°C, precipitation chance ${tomorrow.precipProbability ?? 'unavailable'}%, rainfall ${tomorrow.precip ?? 'unavailable'} mm, snowfall ${tomorrow.snowfall ?? 'unavailable'} cm.${source}${freshness}`
  }
  if (date === 'this week' || date === 'next week' || date === '7.day') {
    const forecast = weather.daily.slice(0, 7).map(day => `${day.date}: ${weatherCodeDescription(day.code)}, ${day.min ?? '--'}–${day.max ?? '--'}°C`).join('; ')
    return `Seven-day forecast for ${place}: ${forecast}.${source}${freshness}`
  }
  const temperature = weather.temperature == null ? 'unavailable' : `${weather.temperature}°C`
  const feelsLike = weather.apparent == null ? 'unavailable' : `${weather.apparent}°C`
  const wind = weather.wind == null ? 'unavailable' : `${weather.wind} km/h`
  const rain = weather.rain == null ? 'unavailable' : `${weather.rain} mm`
  const snow = weather.snowfall == null ? 'unavailable' : `${weather.snowfall} cm`
  return `Current conditions in ${place}: ${weatherCodeDescription(weather.code)}, ${temperature}, feels like ${feelsLike}, wind ${wind}, precipitation chance ${weather.precipProbability ?? 'unavailable'}%, rain ${rain}, snowfall ${snow}. Provider data time: ${weather.dataTimestamp ?? new Date(weather.fetchedAt).toISOString()}.${source}${freshness}`
}

export async function getAssistantStatus(): Promise<'live' | 'offline' | 'unavailable' | 'not-configured' | 'disabled'> {
  try {
    const response = await fetch('/api/assistant', { method: 'GET' })
    if (!response.ok) return 'unavailable'
    const data = await response.json()
    if (data.status === 'configured') return 'live'
    if (data.status === 'not-configured') return 'not-configured'
    if (data.status === 'disabled') return 'disabled'
    return 'unavailable'
  } catch {
    return 'offline'
  }
}
export async function askAssistant(messages: ChatMessage[]): Promise<{ content: string; mode: 'live' | 'offline' | 'unavailable' | 'not-configured' | 'disabled' }> {
  const controller = new AbortController()
  const timeout = window.setTimeout(() => controller.abort(), 12_000)
  try {
    const response = await fetch('/api/assistant', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages }),
      signal: controller.signal,
    })
    if (!response.ok) {
      const data = await response.json().catch(() => null)
      throw new Error(typeof data?.code === 'string' ? data.code : 'ai-unavailable')
    }
    const data = await response.json()
    return { content: data.content, mode: 'live' }
  } catch (error) {
    if (error instanceof Error && (error.message === 'ai-disabled' || error.message === 'ai-not-configured')) {
      return { content: offlineAnswer(messages.at(-1)?.content ?? ''), mode: error.message === 'ai-disabled' ? 'disabled' : 'not-configured' }
    }
    return { content: offlineAnswer(messages.at(-1)?.content ?? ''), mode: 'unavailable' }
  } finally {
    window.clearTimeout(timeout)
  }
}
