import { describe, expect, it } from 'vitest'
import { offlineAnswer } from '../services/assistant.service'

describe('offline safety guide', () => {
  it('provides kit guidance', () => {
    expect(offlineAnswer('What should I include in a winter kit?')).toContain('emergency kit')
  })
  it('provides a safe fallback', () => {
    expect(offlineAnswer('unknown')).toContain('official weather updates')
  })
})
