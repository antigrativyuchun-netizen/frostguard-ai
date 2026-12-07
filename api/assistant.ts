import { GoogleGenAI } from '@google/genai'

const recent = new Map<string, number[]>()
function limited(ip: string) {
  const now = Date.now()
  const hits = (recent.get(ip) ?? []).filter(t => now - t < 60_000)
  if (hits.length >= 20) return false
  hits.push(now)
  recent.set(ip, hits)
  return true
}
export default async function handler(req: any, res: any) {
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin')
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' })
  const ip = String(req.headers['x-forwarded-for'] ?? req.socket?.remoteAddress ?? 'unknown')
  if (!limited(ip)) return res.status(429).json({ error: 'Too many requests. Please try again shortly.' })
  const body = req.body
  if (!body || !Array.isArray(body.messages) || body.messages.length > 20) return res.status(400).json({ error: 'Invalid request' })
  const valid = body.messages.every((m: any) => typeof m.content === 'string' && m.content.length <= 2000 && ['user','assistant'].includes(m.role))
  if (!valid) return res.status(400).json({ error: 'Invalid message format' })
  const key = process.env.GEMINI_API_KEY
  if (!key) return res.status(503).json({ error: 'Gemini is not configured' })
  try {
    const ai = new GoogleGenAI({ apiKey: key })
    const prompt = body.messages.map((m: any) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content}`).join('\n')
    const response = await ai.models.generateContent({
      model: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
      contents: `You are FrostGuard AI, a general educational winter safety assistant. Provide cautious, reputable, non-diagnostic guidance. Never claim to dispatch emergency services or invent warnings/phone numbers. For life-threatening situations, advise the user to contact official local emergency services.\\n\\n${prompt}`,
    })
    const content = response.text?.trim()
    if (!content) throw new Error('Empty response')
    return res.status(200).json({ content })
  } catch {
    return res.status(503).json({ error: 'AI service temporarily unavailable' })
  }
}
