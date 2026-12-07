import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { Session, User } from '@supabase/supabase-js'
import type { City } from '../types'
import { supabase, supabaseConfigured, type CloudStatus } from '../services/supabase.service'
import { copyGuestDataToCurrentScope, KEYS, loadJson, saveJson, setStorageScope } from '../utils/storage'
import { mergeRemoteWithLocal } from '../utils/cloud-sync'

import { SupabaseContext, type SyncContextValue } from './supabase-context'

const isCloudUuid = (id: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)
const normalizeCloudIds = <T extends { id: string }>(items: T[]) =>
  items.map(item => isCloudUuid(item.id) ? item : { ...item, id: crypto.randomUUID() })
function parseCloudCity(value: unknown): City | null {
  if (!value || typeof value !== 'object') return null
  const city = value as Record<string, unknown>
  if (typeof city.name !== 'string' || typeof city.latitude !== 'number' || typeof city.longitude !== 'number') return null
  if (!Number.isFinite(city.latitude) || !Number.isFinite(city.longitude) || city.latitude < -90 || city.latitude > 90 || city.longitude < -180 || city.longitude > 180) return null
  return {
    name: city.name,
    latitude: city.latitude,
    longitude: city.longitude,
    ...(typeof city.country === 'string' ? { country: city.country } : {}),
    ...(typeof city.admin1 === 'string' ? { admin1: city.admin1 } : {}),
    ...(typeof city.timezone === 'string' ? { timezone: city.timezone } : {}),
  }
}

export function SupabaseProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [user, setUser] = useState<User | null>(null)
  const [status, setStatus] = useState<CloudStatus>(supabaseConfigured ? 'connecting' : 'local')
  const [realtimeConnected, setRealtimeConnected] = useState(false)
  const [cloudSyncEnabled, setCloudSyncEnabled] = useState(() => loadJson<boolean>(KEYS.cloudSyncConsent, false))
  const [cloudDataReady, setCloudDataReady] = useState(false)
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(() => loadJson<number | null>(KEYS.lastSync, null))
  const [profileName, setProfileName] = useState(() => loadJson<string>(KEYS.profile, ''))
  const channelRef = useRef<ReturnType<NonNullable<typeof supabase>['channel']> | null>(null)
  const realtimeConnectedRef = useRef(false)
  const activeUserIdRef = useRef<string | null>(null)
  const cloudDataReadyRef = useRef(false)
  const authStateVersionRef = useRef(0)
  const syncPromiseRef = useRef<Promise<void> | null>(null)
  const syncAgainRef = useRef(false)
  const syncNowRef = useRef<(() => Promise<void>) | null>(null)

  useEffect(() => {
    cloudDataReadyRef.current = cloudDataReady
  }, [cloudDataReady])

  useEffect(() => {
    setProfileName(loadJson<string>(KEYS.profile, ''))
  }, [user?.id])

  const applyCloudChecklist = useCallback(async () => {
    if (!supabase || !user) return
    const userId = user.id
    const { data, error } = await supabase
      .from('checklist_items')
      .select('id,title,category,completed,is_custom')
      .eq('user_id', userId)
    if (activeUserIdRef.current !== userId) return
    if (error) {
      setStatus('sync_failed')
      throw error
    }
    if (data) {
      const checklist = data.map(item => ({
        id: item.id,
        title: item.title,
        category: item.category,
        done: item.completed,
        custom: item.is_custom,
      }))
      saveJson(KEYS.checklist, checklist)
      window.dispatchEvent(new CustomEvent('frostguard:checklist-sync', { detail: checklist }))
    }
  }, [user])

  const refreshCloudSnapshot = useCallback(async () => {
    if (!supabase || !user || !cloudSyncEnabled) return
    const userId = user.id
    const preserveLocal = !cloudDataReadyRef.current
    const localPlan = loadJson<{ cloudId?: string; activity: string; items: Array<{ id: string; title: string; detail: string; done: boolean }>; createdAt: string; city?: string; weatherTimestamp?: string | null; riskLevel?: string } | null>(KEYS.plan, null)
    const [profileResult, preferencesResult, plansResult, checklistResult, notificationsResult, sosResult, incidentsResult] = await Promise.all([
      supabase.from('profiles').select('display_name').eq('id', userId).maybeSingle(),
      supabase.from('user_preferences').select('theme,temperature_unit,selected_city,reduced_motion').eq('user_id', userId).maybeSingle(),
      supabase.from('preparedness_plans').select('id,activity_type,selected_city,educational_risk_level,weather_data_timestamp,created_at,updated_at').eq('user_id', userId).order('updated_at', { ascending: false }).limit(100),
      supabase.from('checklist_items').select('id,title,category,completed,is_custom').eq('user_id', userId),
      supabase.from('user_notifications').select('id,title,message,category,is_read,created_at').eq('user_id', userId).order('created_at', { ascending: false }),
      supabase.from('sos_simulations').select('id,simulation_type,created_at').eq('user_id', userId).order('created_at', { ascending: false }),
      supabase.from('community_demo_incidents').select('id,category,fictional_location,simulated_status,created_at').eq('user_id', userId).order('created_at', { ascending: false }),
    ])
    if (activeUserIdRef.current !== userId) return
    const errors = [profileResult.error, preferencesResult.error, plansResult.error, checklistResult.error, notificationsResult.error, sosResult.error, incidentsResult.error]
    const failure = errors.find(error => error)
    if (failure) throw failure

    const localProfileName = loadJson<string>(KEYS.profile, '')
    const remoteProfileName = profileResult.data ? profileResult.data.display_name ?? '' : localProfileName
    saveJson(KEYS.profile, remoteProfileName)
    setProfileName(remoteProfileName)

    if (preferencesResult.data) {
      const localPreferences = loadJson<Record<string, unknown>>(KEYS.prefs, {})
      const remoteCity = parseCloudCity(preferencesResult.data.selected_city)
      const selectedCity = remoteCity ?? parseCloudCity(localPreferences.city)
      saveJson(KEYS.prefs, {
        ...localPreferences,
        theme: preferencesResult.data.theme,
        unit: preferencesResult.data.temperature_unit,
        reduced: preferencesResult.data.reduced_motion,
        ...(selectedCity ? { city: selectedCity } : {}),
      })
      window.dispatchEvent(new CustomEvent('frostguard:preferences-sync', {
        detail: { ...preferencesResult.data, selected_city: selectedCity },
      }))
    }

    const remoteChecklist = (checklistResult.data ?? []).map(item => ({
      id: item.id,
      title: item.title,
      category: item.category,
      done: item.completed,
      custom: item.is_custom,
    }))
    const localChecklist = loadJson<typeof remoteChecklist>(KEYS.checklist, [])
    const checklist = preserveLocal ? mergeRemoteWithLocal(remoteChecklist, localChecklist) : remoteChecklist
    saveJson(KEYS.checklist, checklist)
    window.dispatchEvent(new CustomEvent('frostguard:checklist-sync', { detail: checklist }))

    const plans = plansResult.data ?? []
    const remotePlan = (localPlan?.cloudId ? plans.find(plan => plan.id === localPlan.cloudId) : undefined)
      ?? (localPlan ? plans.find(plan => plan.activity_type === localPlan.activity) : undefined)
      ?? (!localPlan ? plans[0] : undefined)
    if (remotePlan) {
      const { data: planItems, error: planItemsError } = await supabase
        .from('preparedness_plan_items')
        .select('id,title,description,completed')
        .eq('plan_id', remotePlan.id)
        .order('sort_order', { ascending: true })
      if (activeUserIdRef.current !== userId) return
      if (planItemsError) throw planItemsError
      const plan = {
        cloudId: remotePlan.id,
        activity: remotePlan.activity_type,
        items: (planItems ?? []).map(item => ({ id: item.id, title: item.title, detail: item.description, done: item.completed })),
        createdAt: remotePlan.created_at,
        city: remotePlan.selected_city,
        weatherTimestamp: remotePlan.weather_data_timestamp,
        riskLevel: remotePlan.educational_risk_level,
      }
      const mergeLocalPlan = preserveLocal && localPlan
        && (localPlan.cloudId === remotePlan.id || localPlan.activity === remotePlan.activity_type)
      const hydratedPlan = mergeLocalPlan
        ? { ...plan, items: mergeRemoteWithLocal(plan.items, localPlan.items) }
        : plan
      saveJson(KEYS.plan, hydratedPlan)
      window.dispatchEvent(new CustomEvent('frostguard:plan-sync', { detail: hydratedPlan }))
    } else if (!localPlan) {
      saveJson(KEYS.plan, null)
      window.dispatchEvent(new CustomEvent('frostguard:plan-sync', { detail: null }))
    }

    const remoteNotifications = (notificationsResult.data ?? []).map(item => ({
      id: item.id,
      title: item.title,
      message: item.message,
      category: item.category,
      isRead: item.is_read,
      createdAt: item.created_at,
    }))
    const localNotifications = loadJson<typeof remoteNotifications>(KEYS.notifications, [])
    const notifications = preserveLocal ? mergeRemoteWithLocal(remoteNotifications, localNotifications) : remoteNotifications
    saveJson(KEYS.notifications, notifications)
    window.dispatchEvent(new CustomEvent('frostguard:notifications-sync', { detail: notifications }))

    const remoteSosHistory = (sosResult.data ?? []).map(item => ({ id: item.id, type: item.simulation_type, created: item.created_at }))
    const localSosHistory = loadJson<typeof remoteSosHistory>(KEYS.sos, [])
    const sosHistory = preserveLocal ? mergeRemoteWithLocal(remoteSosHistory, localSosHistory) : remoteSosHistory
    saveJson(KEYS.sos, sosHistory)
    window.dispatchEvent(new CustomEvent('frostguard:sos-sync', { detail: sosHistory }))

    const remoteIncidents = (incidentsResult.data ?? []).map(item => ({
      id: item.id,
      category: item.category,
      location: item.fictional_location,
      status: item.simulated_status,
      created: item.created_at,
    }))
    const localIncidents = loadJson<typeof remoteIncidents>(KEYS.incidents, [])
    const incidents = preserveLocal ? mergeRemoteWithLocal(remoteIncidents, localIncidents) : remoteIncidents
    saveJson(KEYS.incidents, incidents)
    window.dispatchEvent(new CustomEvent('frostguard:incidents-sync', { detail: incidents }))
  }, [cloudSyncEnabled, user])

  const syncChecklist = useCallback(async (
    items: Array<{ id: string; category: string; title: string; done: boolean; custom?: boolean }>,
  ) => {
    if (!supabase || !user || !cloudSyncEnabled || !cloudDataReady) return
    const userId = user.id
    if (activeUserIdRef.current !== userId) return
    setStatus('syncing')
    try {
      const { error: upsertError } = await supabase.from('checklist_items').upsert(items.map(item => ({
        id: item.id,
        user_id: userId,
        title: item.title,
        category: item.category,
        completed: item.done,
        is_custom: Boolean(item.custom),
        updated_at: new Date().toISOString(),
      })), { onConflict: 'id' })
      if (upsertError) throw upsertError
      if (activeUserIdRef.current !== userId) return
      const pendingDeletes = loadJson<string[]>(KEYS.checklistDeletes, [])
      if (pendingDeletes.length) {
        const { error: deleteError } = await supabase.from('checklist_items')
          .delete()
          .in('id', pendingDeletes)
          .eq('user_id', userId)
        if (deleteError) throw deleteError
        if (activeUserIdRef.current !== userId) return
        saveJson(KEYS.checklistDeletes, [])
      }
      await applyCloudChecklist()
      if (activeUserIdRef.current !== userId) return
      setStatus(!navigator.onLine ? 'offline' : realtimeConnectedRef.current ? 'live' : 'connecting')
      const now = Date.now()
      setLastSyncedAt(now)
      saveJson(KEYS.lastSync, now)
    } catch {
      if (activeUserIdRef.current === userId) setStatus('sync_failed')
    }
  }, [applyCloudChecklist, cloudDataReady, cloudSyncEnabled, user])

  const performSyncNow = useCallback(async () => {
    if (!supabase || !user) return
    if (!cloudSyncEnabled) return
    if (!cloudDataReadyRef.current) return
    const userId = user.id
    const isCurrentUser = () => activeUserIdRef.current === userId
    if (!isCurrentUser()) return
    const hadHydratedSnapshot = cloudDataReadyRef.current
    const profileNameSnapshot = loadJson<string>(KEYS.profile, '')
    const preferences = loadJson<unknown>(KEYS.prefs, null)
    const savedChecklist = loadJson<Array<{ id: string; category: string; title: string; done: boolean; custom?: boolean }>>(KEYS.checklist, [])
    const checklist = normalizeCloudIds(savedChecklist)
    if (checklist.some((item, index) => item.id !== savedChecklist[index]?.id)) saveJson(KEYS.checklist, checklist)
    const checklistDeletes = loadJson<string[]>(KEYS.checklistDeletes, [])
    const savedPlan = loadJson<{ cloudId?: string; activity: string; items: Array<{ id: string; title: string; detail: string; done: boolean }>; createdAt: string; city?: string; weatherTimestamp?: string | null; riskLevel?: string } | null>(KEYS.plan, null)
    const localPlan = savedPlan ? { ...savedPlan, items: normalizeCloudIds(savedPlan.items) } : null
    if (localPlan && localPlan.items.some((item, index) => item.id !== savedPlan?.items[index]?.id)) saveJson(KEYS.plan, localPlan)
    const planDeletes = loadJson<string[]>(KEYS.planDeletes, [])
    const savedSosHistory = loadJson<Array<{ id: string; type: string; created: string }>>(KEYS.sos, [])
    const sosHistory = normalizeCloudIds(savedSosHistory)
    if (sosHistory.some((item, index) => item.id !== savedSosHistory[index]?.id)) saveJson(KEYS.sos, sosHistory)
    const savedIncidents = loadJson<Array<{ id: string; category: string; location: string; status: string; created: string }>>(KEYS.incidents, [])
    const incidents = normalizeCloudIds(savedIncidents)
    if (incidents.some((item, index) => item.id !== savedIncidents[index]?.id)) saveJson(KEYS.incidents, incidents)
    const notifications = loadJson<Array<{ id: string; title: string; message: string; category: string; isRead: boolean; createdAt: string }>>(KEYS.notifications, [])
    setStatus('syncing')
    try {
      if (profileNameSnapshot.trim()) {
        const { error } = await supabase.from('profiles').upsert({
          id: userId,
          display_name: profileNameSnapshot.trim().slice(0, 80),
          updated_at: new Date().toISOString(),
        }, { onConflict: 'id' })
        if (error) throw error
      }
      if (!isCurrentUser()) return
      if (preferences) {
        const preferencesRecord = preferences as Record<string, unknown>
        const { error } = await supabase.from('user_preferences').upsert({
          user_id: userId,
          theme: preferencesRecord.theme ?? 'light',
          temperature_unit: preferencesRecord.unit ?? 'celsius',
          selected_city: parseCloudCity(preferencesRecord.city) ?? {
            name: 'Tashkent',
            latitude: 41.2995,
            longitude: 69.2401,
            country: 'Uzbekistan',
          },
          reduced_motion: preferencesRecord.reduced ?? false,
          updated_at: new Date().toISOString(),
        }, { onConflict: 'user_id' })
        if (error) throw error
      }
      if (!isCurrentUser()) return
      if (checklist.length) {
        const { error } = await supabase.from('checklist_items').upsert(checklist.map(item => ({
          id: item.id,
          user_id: userId,
          title: item.title,
          category: item.category,
          completed: item.done,
          is_custom: Boolean(item.custom),
          updated_at: new Date().toISOString(),
        })), { onConflict: 'id' })
        if (error) throw error
      }
      if (!isCurrentUser()) return
      if (checklistDeletes.length) {
        const { error: deleteError } = await supabase.from('checklist_items')
          .delete()
          .in('id', checklistDeletes)
          .eq('user_id', userId)
        if (deleteError) throw deleteError
        if (!isCurrentUser()) return
        saveJson(KEYS.checklistDeletes, [])
      }
      const { data: cloudChecklist, error } = await supabase
        .from('checklist_items')
        .select('id,title,category,completed,is_custom')
        .eq('user_id', userId)
      if (error) throw error
      if (!isCurrentUser()) return
      if (cloudChecklist) {
        const merged = new Map<string, { id: string; title: string; category: string; done: boolean; custom: boolean }>()
        cloudChecklist.forEach(item => merged.set(item.id, {
          id: item.id,
          title: item.title,
          category: item.category,
          done: item.completed,
          custom: item.is_custom,
        }))
        checklist.forEach(item => {
          if (!merged.has(item.id)) merged.set(item.id, {
            id: item.id,
            title: item.title,
            category: item.category,
            done: item.done,
            custom: Boolean(item.custom),
          })
        })
        saveJson(KEYS.checklist, [...merged.values()])
      }

      if (!isCurrentUser()) return
      if (planDeletes.length) {
        const { error: deletePlanError } = await supabase.from('preparedness_plans')
          .delete()
          .in('id', planDeletes)
          .eq('user_id', userId)
        if (deletePlanError) throw deletePlanError
        if (!isCurrentUser()) return
        saveJson(KEYS.planDeletes, [])
      }
      if (localPlan) {
        const { data: existingPlans, error: existingPlansError } = await supabase
          .from('preparedness_plans')
          .select('id')
          .eq('user_id', userId)
          .eq('activity_type', localPlan.activity)
          .limit(1)
        if (existingPlansError) throw existingPlansError
        const planId = localPlan.cloudId ?? existingPlans?.[0]?.id ?? crypto.randomUUID()
        if (localPlan.cloudId !== planId) {
          localPlan.cloudId = planId
          if (isCurrentUser()) saveJson(KEYS.plan, localPlan)
        }
        const { error: planError } = await supabase.from('preparedness_plans').upsert({
          id: planId,
          user_id: userId,
          activity_type: localPlan.activity,
          selected_city: localPlan.city ?? 'Tashkent',
          educational_risk_level: (['Low','Moderate','High','Severe','Unknown'].includes(localPlan.riskLevel ?? '') ? localPlan.riskLevel : 'Unknown') as 'Low' | 'Moderate' | 'High' | 'Severe' | 'Unknown',
          weather_data_timestamp: localPlan.weatherTimestamp ?? null,
          updated_at: new Date().toISOString(),
        }, { onConflict: 'id' })
        if (planError) throw planError
        const { error: planItemsError } = await supabase.from('preparedness_plan_items').upsert(localPlan.items.map((item, index) => ({
          id: item.id,
          plan_id: planId,
          title: item.title,
          description: item.detail,
          completed: item.done,
          sort_order: index,
          updated_at: new Date().toISOString(),
        })), { onConflict: 'id' })
        if (planItemsError) throw planItemsError
        if (hadHydratedSnapshot) {
          const { data: remotePlanItems, error: remotePlanItemsError } = await supabase
            .from('preparedness_plan_items')
            .select('id')
            .eq('plan_id', planId)
          if (remotePlanItemsError) throw remotePlanItemsError
          const localPlanItemIds = new Set(localPlan.items.map(item => item.id))
          const removedPlanItemIds = (remotePlanItems ?? []).map(item => item.id).filter(id => !localPlanItemIds.has(id))
          if (removedPlanItemIds.length) {
            const { error } = await supabase.from('preparedness_plan_items').delete().in('id', removedPlanItemIds).eq('plan_id', planId)
            if (error) throw error
          }
        }
      }

      if (!isCurrentUser()) return
      if (sosHistory.length) {
        const { error } = await supabase.from('sos_simulations').upsert(sosHistory.map(item => ({
          id: item.id,
          user_id: userId,
          simulation_type: item.type,
          simulation_status: 'completed',
          is_demo: true,
          created_at: item.created,
        })), { onConflict: 'id' })
        if (error) throw error
      }

      if (!isCurrentUser()) return
      if (incidents.length) {
        const { error } = await supabase.from('community_demo_incidents').upsert(incidents.map(item => ({
          id: item.id,
          user_id: userId,
          category: item.category,
          fictional_location: item.location,
          simulated_status: (['Simulated','Monitoring','Resolved','Closed'].includes(item.status) ? item.status : 'Simulated') as 'Simulated' | 'Monitoring' | 'Resolved' | 'Closed',
          is_demo: true,
          created_at: item.created,
          updated_at: new Date().toISOString(),
        })), { onConflict: 'id' })
        if (error) throw error
      }
      if (!isCurrentUser()) return
      if (notifications.length) {
        const { error } = await supabase.from('user_notifications').upsert(notifications.map(item => ({
          id: item.id,
          user_id: userId,
          title: item.title,
          message: item.message,
          category: item.category,
          is_read: item.isRead,
          created_at: item.createdAt,
        })), { onConflict: 'id' })
        if (error) throw error
      }
      if (hadHydratedSnapshot) {
        const [remoteSos, remoteIncidents, remoteNotifications] = await Promise.all([
          supabase.from('sos_simulations').select('id').eq('user_id', userId),
          supabase.from('community_demo_incidents').select('id').eq('user_id', userId),
          supabase.from('user_notifications').select('id').eq('user_id', userId),
        ])
        if (!isCurrentUser()) return
        if (remoteSos.error) throw remoteSos.error
        if (remoteIncidents.error) throw remoteIncidents.error
        if (remoteNotifications.error) throw remoteNotifications.error
        const localSosIds = new Set(sosHistory.map(item => item.id))
        const localIncidentIds = new Set(incidents.map(item => item.id))
        const localNotificationIds = new Set(notifications.map(item => item.id))
        const removedSosIds = (remoteSos.data ?? []).map(item => item.id).filter(id => !localSosIds.has(id))
        const removedIncidentIds = (remoteIncidents.data ?? []).map(item => item.id).filter(id => !localIncidentIds.has(id))
        const removedNotificationIds = (remoteNotifications.data ?? []).map(item => item.id).filter(id => !localNotificationIds.has(id))
        if (removedSosIds.length) {
          const { error } = await supabase.from('sos_simulations').delete().in('id', removedSosIds).eq('user_id', userId)
          if (error) throw error
        }
        if (removedIncidentIds.length) {
          const { error } = await supabase.from('community_demo_incidents').delete().in('id', removedIncidentIds).eq('user_id', userId)
          if (error) throw error
        }
        if (removedNotificationIds.length) {
          const { error } = await supabase.from('user_notifications').delete().in('id', removedNotificationIds).eq('user_id', userId)
          if (error) throw error
        }
      }
      if (!isCurrentUser()) return
      await refreshCloudSnapshot()
      if (!isCurrentUser()) return
      const now = Date.now()
      setLastSyncedAt(now)
      saveJson(KEYS.lastSync, now)
      setStatus(!navigator.onLine ? 'offline' : realtimeConnectedRef.current ? 'live' : 'connecting')
      cloudDataReadyRef.current = true
      setCloudDataReady(true)
    } catch {
      if (isCurrentUser()) setStatus('sync_failed')
    }
  }, [cloudSyncEnabled, refreshCloudSnapshot, user])

  const syncNow = useCallback(async () => {
    if (syncPromiseRef.current) {
      syncAgainRef.current = true
      return
    }
    const request = performSyncNow()
    syncPromiseRef.current = request
    try {
      await request
    } finally {
      if (syncPromiseRef.current === request) syncPromiseRef.current = null
      if (syncAgainRef.current) {
        syncAgainRef.current = false
        queueMicrotask(() => { void syncNowRef.current?.() })
      }
    }
  }, [performSyncNow])

  useEffect(() => {
    syncNowRef.current = syncNow
  }, [syncNow])

  const updateProfile = useCallback(async (displayName: string) => {
    if (!user || activeUserIdRef.current !== user.id) return 'The active account changed. Please retry.'
    const cleanName = displayName.trim().slice(0, 80)
    setProfileName(cleanName)
    saveJson(KEYS.profile, cleanName)
    if (!supabase || !cloudSyncEnabled) return null
    if (!cloudDataReady) return 'Cloud data is still loading. Please try again shortly.'
    const userId = user.id
    setStatus('syncing')
    try {
      const { error } = await supabase.from('profiles').upsert({
        id: userId,
        display_name: cleanName || null,
        updated_at: new Date().toISOString(),
      }, { onConflict: 'id' })
      if (error) throw error
      if (activeUserIdRef.current !== userId) return 'Account changed during profile update.'
      setStatus(realtimeConnectedRef.current ? 'live' : 'connecting')
      return null
    } catch (error) {
      if (activeUserIdRef.current === userId) setStatus('sync_failed')
      return error instanceof Error ? error.message : 'Profile update failed.'
    }
  }, [cloudDataReady, cloudSyncEnabled, user])

  const updateCloudSyncConsent = useCallback((enabled: boolean) => {
    if (enabled) copyGuestDataToCurrentScope()
    saveJson(KEYS.cloudSyncConsent, enabled)
    setCloudSyncEnabled(enabled)
    if (!enabled) {
      cloudDataReadyRef.current = false
      setCloudDataReady(false)
    }
  }, [])

  useEffect(() => {
    if (!supabase) return
    let active = true
    const initialVersion = authStateVersionRef.current
    supabase.auth.getSession().then(({ data }) => {
      if (!active || authStateVersionRef.current !== initialVersion) return
      setStorageScope(data.session?.user.id ?? null)
      activeUserIdRef.current = data.session?.user.id ?? null
      setSession(data.session)
      setUser(data.session?.user ?? null)
      setCloudSyncEnabled(loadJson<boolean>(KEYS.cloudSyncConsent, false))
      setLastSyncedAt(loadJson<number | null>(KEYS.lastSync, null))
      realtimeConnectedRef.current = false
      setRealtimeConnected(false)
      setStatus(data.session ? 'offline' : 'local')
    })
    const { data } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      authStateVersionRef.current += 1
      const nextUserId = nextSession?.user.id ?? null
      const userChanged = activeUserIdRef.current !== nextUserId
      activeUserIdRef.current = nextUserId
      setStorageScope(nextSession?.user.id ?? null)
      setSession(nextSession)
      setUser(current => current?.id === nextSession?.user.id ? current : nextSession?.user ?? null)
      setCloudSyncEnabled(loadJson<boolean>(KEYS.cloudSyncConsent, false))
      setLastSyncedAt(loadJson<number | null>(KEYS.lastSync, null))
      realtimeConnectedRef.current = false
      setRealtimeConnected(false)
      if (userChanged) {
        cloudDataReadyRef.current = false
        setCloudDataReady(false)
      }
      setStatus(nextSession ? 'connecting' : 'local')
    })
    return () => {
      active = false
      data.subscription.unsubscribe()
    }
  }, [])

  useEffect(() => {
    if (!supabase || !user || !cloudSyncEnabled) {
      channelRef.current?.unsubscribe()
      channelRef.current = null
      realtimeConnectedRef.current = false
      setRealtimeConnected(false)
      return
    }
    const client = supabase
    const channel = client.channel(`frostguard-user-${user.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'checklist_items', filter: `user_id=eq.${user.id}` }, () => {
        void applyCloudChecklist().catch(() => setStatus('sync_failed'))
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'preparedness_plans', filter: `user_id=eq.${user.id}` }, () => {
        void refreshCloudSnapshot().catch(() => setStatus('sync_failed'))
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'preparedness_plan_items' }, () => {
        void refreshCloudSnapshot().catch(() => setStatus('sync_failed'))
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'user_preferences', filter: `user_id=eq.${user.id}` }, () => {
        void refreshCloudSnapshot().catch(() => setStatus('sync_failed'))
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'user_notifications', filter: `user_id=eq.${user.id}` }, () => {
        void refreshCloudSnapshot().catch(() => setStatus('sync_failed'))
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'sos_simulations', filter: `user_id=eq.${user.id}` }, () => {
        void refreshCloudSnapshot().catch(() => setStatus('sync_failed'))
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'community_demo_incidents', filter: `user_id=eq.${user.id}` }, () => {
        void refreshCloudSnapshot().catch(() => setStatus('sync_failed'))
      })
      .subscribe(state => {
        if (state === 'SUBSCRIBED') {
          realtimeConnectedRef.current = true
          setRealtimeConnected(true)
          setStatus(navigator.onLine ? 'live' : 'offline')
        }
        if (state === 'CHANNEL_ERROR' || state === 'TIMED_OUT' || state === 'CLOSED') {
          realtimeConnectedRef.current = false
          setRealtimeConnected(false)
          setStatus(state === 'CLOSED' ? 'connecting' : 'sync_failed')
        }
      })
    channelRef.current = channel
    return () => { client.removeChannel(channel) }
  }, [applyCloudChecklist, cloudSyncEnabled, refreshCloudSnapshot, user])

  useEffect(() => {
    const online = () => { if (user) void syncNow() }
    const offline = () => setStatus('offline')
    window.addEventListener('online', online)
    window.addEventListener('offline', offline)
    return () => {
      window.removeEventListener('online', online)
      window.removeEventListener('offline', offline)
    }
  }, [user, syncNow])

  useEffect(() => {
    if (!user || !cloudSyncEnabled) {
      cloudDataReadyRef.current = false
      setCloudDataReady(false)
      return
    }
    let active = true
    const userId = user.id
    cloudDataReadyRef.current = false
    setCloudDataReady(false)
    const hydrateAndSync = async () => {
      try {
        await refreshCloudSnapshot()
        if (!active || activeUserIdRef.current !== userId) return
        cloudDataReadyRef.current = true
        setCloudDataReady(true)
        await syncNow()
      } catch {
        if (active && activeUserIdRef.current === userId) setStatus('sync_failed')
      }
    }
    void hydrateAndSync()
    return () => { active = false }
  }, [cloudSyncEnabled, refreshCloudSnapshot, syncNow, user])

  const signIn = useCallback(async (email: string) => {
    if (!supabase) return 'Supabase is not configured.'
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: `${window.location.origin}/app/settings` },
    })
    return error?.message ?? null
  }, [])

  const signInWithPassword = useCallback(async (email: string, password: string) => {
    if (!supabase) return 'Supabase is not configured.'
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    return error?.message ?? null
  }, [])

  const signUp = useCallback(async (email: string, password: string) => {
    if (!supabase) return 'Supabase is not configured.'
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: { emailRedirectTo: `${window.location.origin}/app/settings` },
    })
    return error?.message ?? null
  }, [])

  const requestPasswordReset = useCallback(async (email: string) => {
    if (!supabase) return 'Supabase is not configured.'
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/app/settings?recovery=1`,
    })
    return error?.message ?? null
  }, [])

  const updatePassword = useCallback(async (password: string) => {
    if (!supabase) return 'Supabase is not configured.'
    const { error } = await supabase.auth.updateUser({ password })
    return error?.message ?? null
  }, [])

  const signOut = useCallback(async () => {
    if (!supabase) return null
    updateCloudSyncConsent(false)
    const { error } = await supabase.auth.signOut()
    if (!error) {
      setStatus('local')
    }
    return error?.message ?? null
  }, [updateCloudSyncConsent])

  const deleteCloudData = useCallback(async () => {
    if (!supabase || !user) return 'No authenticated Supabase account.'
    const userId = user.id
    if (activeUserIdRef.current !== userId) return 'The active account changed. Please retry from its settings.'
    setStatus('syncing')
    try {
      const tables = ['user_notifications', 'sos_simulations', 'community_demo_incidents', 'preparedness_plans', 'checklist_items', 'user_preferences']
      for (const table of tables) {
        const { error } = await supabase.from(table).delete().eq('user_id', userId)
        if (error) throw error
      }
      const { error: profileError } = await supabase.from('profiles').delete().eq('id', userId)
      if (profileError) throw profileError
      if (activeUserIdRef.current !== userId) return 'Cloud data was deleted for the original account, but the active account changed.'
      updateCloudSyncConsent(false)
      cloudDataReadyRef.current = false
      setCloudDataReady(false)
      setStatus('local')
      return null
    } catch (error) {
      if (activeUserIdRef.current === userId) setStatus('sync_failed')
      return error instanceof Error ? error.message : 'Cloud deletion failed.'
    }
  }, [updateCloudSyncConsent, user])

  const value = useMemo<SyncContextValue>(() => ({
    configured: supabaseConfigured,
    user,
    session,
    status,
    realtimeConnected,
    cloudSyncEnabled,
    cloudDataReady,
    lastSyncedAt,
    profileName,
    updateCloudSyncConsent,
    updateProfile,
    signIn,
    signInWithPassword,
    signUp,
    requestPasswordReset,
    updatePassword,
    signOut,
    syncNow,
    syncChecklist,
    deleteCloudData,
  }), [user, session, status, realtimeConnected, cloudSyncEnabled, cloudDataReady, lastSyncedAt, profileName, updateCloudSyncConsent, updateProfile, signIn, signInWithPassword, signUp, requestPasswordReset, updatePassword, signOut, syncNow, syncChecklist, deleteCloudData])

  return <SupabaseContext.Provider value={value}>{children}</SupabaseContext.Provider>
}
