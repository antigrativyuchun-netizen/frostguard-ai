let storageScope = 'guest'

function scopedKey(key: string) {
  return storageScope === 'guest' ? key : `frostguard.account.${storageScope}.${key}`
}

export function setStorageScope(userId: string | null) {
  storageScope = userId ?? 'guest'
}

export function clearCurrentStorageScope() {
  const prefix = storageScope === 'guest' ? 'frostguard.' : `frostguard.account.${storageScope}.`
  for (let index = localStorage.length - 1; index >= 0; index -= 1) {
    const key = localStorage.key(index)
    if (key?.startsWith(prefix)) localStorage.removeItem(key)
  }
}

export const KEYS = {
  checklist: 'frostguard.checklist.v1',
  checklistDeletes: 'frostguard.checklist-deletes.v1',
  prefs: 'frostguard.preferences.v1',
  sos: 'frostguard.sos.v1',
  incidents: 'frostguard.incidents.v1',
  chat: 'frostguard.chat.v1',
  notifications: 'frostguard.notifications.v1',
  plan: 'frostguard.plan.v1',
  planDeletes: 'frostguard.plan-deletes.v1',
  profile: 'frostguard.profile.v1',
  lastSync: 'frostguard.last-sync.v1',
  cloudSyncConsent: 'frostguard.cloud-sync-consent.v1',
  onboarding: 'frostguard.onboarding.v1',
  locationPrompt: 'frostguard.location-prompt.v1',
  location: 'frostguard.location.v1',
  locationConsent: 'frostguard.location-consent.v1',
}

export function copyGuestDataToCurrentScope() {
  if (storageScope === 'guest') return
  const guestDataKeys = [KEYS.checklist, KEYS.checklistDeletes, KEYS.prefs, KEYS.plan, KEYS.planDeletes, KEYS.profile, KEYS.sos, KEYS.incidents, KEYS.notifications]
  for (const key of guestDataKeys) {
    const guestValue = localStorage.getItem(key)
    const accountKey = scopedKey(key)
    if (guestValue && localStorage.getItem(accountKey) === null) localStorage.setItem(accountKey, guestValue)
  }
}

export function loadJson<T>(key: string, fallback: T): T {
  try { const value = localStorage.getItem(scopedKey(key)); return value ? JSON.parse(value) as T : fallback } catch { return fallback }
}
export function saveJson(key: string, value: unknown) { localStorage.setItem(scopedKey(key), JSON.stringify(value)) }
