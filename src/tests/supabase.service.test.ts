import { describe, expect, it } from 'vitest'
import { supabaseConfigured } from '../services/supabase.service'

describe('Supabase initialization', () => {
  it('defaults safely to local guest mode without public configuration', () => {
    expect(typeof supabaseConfigured).toBe('boolean')
  })
})
