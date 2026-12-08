function normalize(value: string) {
  const normalized = value.toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zа-я0-9]+/gi, ' ')
    .trim()
  return normalized
    .replace(/самаркандская|самарканд/gi, 'samarkand')
    .replace(/бухарская|бухара|бухар/gi, 'bukhara')
    .replace(/ташкентская|ташкент/gi, 'tashkent')
    .replace(/\b(samarqand|samarkand|semerkand)\b/gi, 'samarkand')
    .replace(/\b(buxoro|bukhara)\b/gi, 'bukhara')
    .replace(/\b(toshkent|tashkent)\b/gi, 'tashkent')
}

function matchesArea(area: string, city: Record<string, unknown>) {
  const normalizedArea = normalize(area).replace(/ (oblasti|oblast|область|region|province|district).*$/u, '').replace(/ (предгорные|горные).*$/u, '')
  const names = normalize([city.admin1, city.district, city.name].filter((value): value is string => typeof value === 'string').join(' '))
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
  return aliasGroups.some(group => group.some(alias => names.includes(alias) && normalizedArea.includes(alias)))
}

function textTag(entry: string, tag: string) {
  const match = entry.match(new RegExp(`<${tag}(?:[^>]*)>([\\s\\S]*?)<\\/${tag}>`, 'i'))
  return match?.[1]?.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/<[^>]+>/g, '').trim() ?? ''
}

function alternateLink(entry: string) {
  const match = entry.match(/<link[^>]+rel=["']alternate["'][^>]+href=["']([^"']+)["'][^>]*\/?>/i)
  return match?.[1] ?? 'https://meteoalert.meteoinfo.ru/uzbekistan/cap-feed/ru/atom.xml'
}

export default async function handler(req: any, res: any) {
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=300')
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' })

  const country = String(req.query.country ?? '')
  const isUzbekistan = /uzbekistan|uzbek|узбе/i.test(country)
  if (!isUzbekistan) return res.status(200).json({ status: 'live', alerts: [] })

  try {
    const response = await fetch('https://meteoalert.meteoinfo.ru/uzbekistan/cap-feed/ru/atom.xml', {
      headers: { Accept: 'application/atom+xml, application/xml;q=0.9, */*;q=0.8' },
      signal: AbortSignal.timeout(12_000),
    })
    if (!response.ok) return res.status(200).json({ status: 'unavailable', alerts: [] })
    const xml = await response.text()
    const entries = xml.match(/<entry[\s\S]*?<\/entry>/gi) ?? []
    const alerts = entries.map(entry => {
      const title = textTag(entry, 'title') || 'Weather warning'
      const summary = textTag(entry, 'summary')
      const separator = summary.indexOf(':')
      const area = separator >= 0 ? summary.slice(0, separator).trim() : summary.trim()
      const id = textTag(entry, 'id') || `${title}-${area}`
      const issuedAt = textTag(entry, 'published') || null
      const updatedAt = textTag(entry, 'updated') || issuedAt
      const severityMatch = summary.match(/уровень опасности\s+(\d)\s+из\s+(\d)/i)
      const level = severityMatch?.[1] ? Number(severityMatch[1]) : 1
      return {
        id,
        title,
        authority: 'Uzhydromet',
        area,
        severity: level >= 3 ? 'Extreme' : level >= 2 ? 'Severe' : 'Advisory',
        issuedAt,
        updatedAt,
        sourceUrl: alternateLink(entry),
        instructions: summary || 'Follow the issuing authority’s official instructions.',
      }
    }).filter(alert => matchesArea(alert.area, req.query))

    return res.status(200).json({ status: 'live', alerts })
  } catch {
    return res.status(200).json({ status: 'unavailable', alerts: [] })
  }
}
