import { beforeEach, describe, expect, it } from 'vitest'
import { clearCurrentStorageScope, copyGuestDataToCurrentScope, KEYS, loadJson, saveJson, setStorageScope } from '../utils/storage'

beforeEach(() => {
  localStorage.clear()
  setStorageScope(null)
})
describe('versioned local storage', () => {
  it('round trips JSON values', () => {
    saveJson('test', { done: true })
    expect(loadJson('test', { done: false })).toEqual({ done: true })
  })
  it('uses a fallback for invalid JSON', () => {
    localStorage.setItem('test', '{bad')
    expect(loadJson('test', ['fallback'])).toEqual(['fallback'])
  })
  it('isolates app data between authenticated accounts', () => {
    setStorageScope('user-a')
    saveJson(KEYS.checklist, [{ id: 'a' }])

    setStorageScope('user-b')
    expect(loadJson(KEYS.checklist, [])).toEqual([])
    saveJson(KEYS.checklist, [{ id: 'b' }])

    setStorageScope('user-a')
    expect(loadJson(KEYS.checklist, [])).toEqual([{ id: 'a' }])
    setStorageScope('user-b')
    expect(loadJson(KEYS.checklist, [])).toEqual([{ id: 'b' }])
  })
  it('copies guest data only into empty account storage after consent', () => {
    saveJson(KEYS.checklist, [{ id: 'guest' }])
    setStorageScope('user-a')
    copyGuestDataToCurrentScope()
    expect(loadJson(KEYS.checklist, [])).toEqual([{ id: 'guest' }])

    saveJson(KEYS.checklist, [{ id: 'account' }])
    setStorageScope(null)
    saveJson(KEYS.checklist, [{ id: 'new-guest' }])
    setStorageScope('user-a')
    copyGuestDataToCurrentScope()
    expect(loadJson(KEYS.checklist, [])).toEqual([{ id: 'account' }])
  })
  it('clears only the active account namespace', () => {
    saveJson(KEYS.checklist, [{ id: 'guest' }])
    setStorageScope('user-a')
    saveJson(KEYS.checklist, [{ id: 'account' }])
    clearCurrentStorageScope()
    expect(loadJson(KEYS.checklist, [])).toEqual([])
    setStorageScope(null)
    expect(loadJson(KEYS.checklist, [])).toEqual([{ id: 'guest' }])
  })
})
