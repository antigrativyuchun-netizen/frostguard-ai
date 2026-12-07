export type ChatMessage = { role: 'user' | 'assistant'; content: string }

const answers: [RegExp, string][] = [
  [/kit|include|supplies/i, 'Build an emergency kit with drinking water, shelf-stable food, warm clothing, blankets, a flashlight, batteries, a phone charger, medication, and copies of essential documents. Check and refresh it regularly.'],
  [/home|freezing|storm/i, 'Insulate exposed pipes, keep indoor temperatures safe, test your smoke and carbon-monoxide alarms, and maintain a safe heat source. Never operate grills or engines indoors.'],
  [/travel|road|vehicle/i, 'Check official forecasts and road notices, avoid unnecessary travel, tell someone your route, and carry a winter kit with blankets, food, water, traction aids, and a charged phone.'],
  [/vulnerable|family|neighbor/i, 'Arrange regular check-ins, confirm medication and heating needs, and agree on a safe place or support plan for severe weather. Respect individual preferences and avoid exposing anyone to risk.'],
]
export function offlineAnswer(question: string) {
  return answers.find(([pattern]) => pattern.test(question))?.[1]
    ?? 'Prepare in advance: monitor official weather updates, dress in warm layers, keep charged devices and essential supplies ready, and avoid unnecessary travel when conditions are hazardous.'
}
export async function askAssistant(messages: ChatMessage[]): Promise<{ content: string; mode: 'live' | 'offline' | 'unavailable' }> {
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
      if (response.status === 503) throw new Error('service-unavailable')
      throw new Error('AI unavailable')
    }
    const data = await response.json()
    return { content: data.content, mode: 'live' }
  } catch (error) {
    if (error instanceof Error && error.message === 'service-unavailable') {
      return { content: offlineAnswer(messages.at(-1)?.content ?? ''), mode: 'offline' }
    }
    return { content: offlineAnswer(messages.at(-1)?.content ?? ''), mode: 'unavailable' }
  } finally {
    window.clearTimeout(timeout)
  }
}
