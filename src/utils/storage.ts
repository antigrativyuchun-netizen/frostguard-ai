export const KEYS = {
  checklist: 'frostguard.checklist.v1',
  prefs: 'frostguard.preferences.v1',
  sos: 'frostguard.sos.v1',
  incidents: 'frostguard.incidents.v1',
  chat: 'frostguard.chat.v1',
  plan: 'frostguard.plan.v1',
  lastSync: 'frostguard.last-sync.v1',
  cloudSyncConsent: 'frostguard.cloud-sync-consent.v1',
  onboarding: 'frostguard.onboarding.v1',
  locationPrompt: 'frostguard.location-prompt.v1',
  location: 'frostguard.location.v1',
  locationConsent: 'frostguard.location-consent.v1',
}
export function loadJson<T>(key: string, fallback: T): T {
  try { const value = localStorage.getItem(key); return value ? JSON.parse(value) as T : fallback } catch { return fallback }
}
export function saveJson(key: string, value: unknown) { localStorage.setItem(key, JSON.stringify(value)) }
