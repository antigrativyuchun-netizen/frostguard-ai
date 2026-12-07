import { describe, expect, it } from 'vitest'
import { assessWinterRisk } from '../utils/risk-engine'

describe('winter risk engine', () => {
  it('returns Unknown for stale weather', () => {
    expect(assessWinterRisk({ fetchedAt: Date.now() - 3600001 }).level).toBe('Unknown')
  })
  it('detects severe cold and snowfall', () => {
    const risk = assessWinterRisk({ temperature: -20, wind: 45, gust: 60, snowfall: 6, fetchedAt: Date.now() })
    expect(risk.level).toBe('Severe')
  })
  it('returns Low when no elevated factors are present', () => {
    expect(assessWinterRisk({ temperature: 5, wind: 10, snowfall: 0, fetchedAt: Date.now() }).level).toBe('Low')
  })
  it('returns Unknown when required weather fields are missing', () => {
    expect(assessWinterRisk({ temperature: null, wind: null, gust: null, snowfall: null, fetchedAt: Date.now() }).level).toBe('Unknown')
  })
})
