export type RiskLevel = 'Low' | 'Moderate' | 'High' | 'Severe' | 'Unknown'
export function assessWinterRisk(w: Partial<{ temperature: number | null; wind: number | null; gust: number | null; snowfall: number | null; precipitation: number | null; fetchedAt: number }>) {
  if (w.fetchedAt == null || Date.now() - w.fetchedAt > 60 * 60 * 1000) {
    return { level: 'Unknown' as RiskLevel, score: 0, factors: ['Weather data is missing or older than one hour'], actions: ['Check official local weather information before travel'] }
  }
  if (w.temperature == null && w.wind == null && w.gust == null && w.snowfall == null) {
    return { level: 'Unknown' as RiskLevel, score: 0, factors: ['Required weather inputs are missing'], actions: ['Check official local weather information before travel'] }
  }
  const factors: string[] = []
  let score = 0
  if (w.temperature != null && w.temperature <= -15) { score += 3; factors.push('Extreme cold') }
  else if (w.temperature != null && w.temperature <= -5) { score += 2; factors.push('Freezing temperatures') }
  if (w.wind != null && w.wind >= 40) { score += 2; factors.push('Strong winds') }
  else if (w.wind != null && w.wind >= 25) { score += 1; factors.push('Breezy conditions') }
  if (w.gust != null && w.gust >= 55) { score += 2; factors.push('Dangerous gusts') }
  if (w.snowfall != null && w.snowfall >= 5) { score += 3; factors.push('Heavy snowfall') }
  else if (w.snowfall != null && w.snowfall >= 1) { score += 1; factors.push('Active snowfall') }
  const level: RiskLevel = score >= 7 ? 'Severe' : score >= 4 ? 'High' : score >= 2 ? 'Moderate' : 'Low'
  if (!factors.length) factors.push('No elevated factors detected in available data')
  return {
    level,
    score,
    factors,
    actions: level === 'Severe' || level === 'High'
      ? ['Avoid unnecessary travel', 'Charge devices and prepare emergency supplies', 'Monitor official local alerts']
      : ['Dress in warm layers', 'Keep an emergency kit accessible', 'Check conditions before travel'],
  }
}
