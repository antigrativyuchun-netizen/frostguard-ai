import { beforeEach, describe, expect, it } from 'vitest'
import { loadJson, saveJson } from '../utils/storage'

beforeEach(() => localStorage.clear())
describe('versioned local storage', () => {
  it('round trips JSON values', () => {
    saveJson('test', { done: true })
    expect(loadJson('test', { done: false })).toEqual({ done: true })
  })
  it('uses a fallback for invalid JSON', () => {
    localStorage.setItem('test', '{bad')
    expect(loadJson('test', ['fallback'])).toEqual(['fallback'])
  })
})
