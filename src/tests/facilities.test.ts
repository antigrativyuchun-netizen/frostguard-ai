import { describe, expect, it } from 'vitest'
import { buildOverpassQuery, haversineKmForTest } from '../../api/facilities'

describe('facility query safety', () => {
  it('creates a bounded query for every requested category', () => {
    const query = buildOverpassQuery(41.2995, 69.2401, 3, ['hospital', 'pharmacy'])
    expect(query).toContain('(around:3000,41.2995,69.2401)')
    expect(query).toContain('nwr["amenity"="hospital"]')
    expect(query).toContain('nwr["amenity"="pharmacy"]')
    expect(query).not.toContain('http')
  })

  it('rejects invalid coordinates and radii', () => {
    expect(() => buildOverpassQuery(91, 69, 3, ['hospital'])).toThrow('Invalid coordinates')
    expect(() => buildOverpassQuery(41.2995, 69.2401, 51, ['hospital'])).toThrow('Invalid facility')
  })

  it('measures out-of-radius geographic responses', () => {
    expect(haversineKmForTest(41.2995, 69.2401, 41.3005, 69.2411)).toBeLessThan(1)
    expect(haversineKmForTest(41.2995, 69.2401, 47.2208, 9.6041)).toBeGreaterThan(3000)
  })
})
