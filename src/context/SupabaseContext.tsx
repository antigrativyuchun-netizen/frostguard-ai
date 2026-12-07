import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { Session, User } from '@supabase/supabase-js'
import { supabase, supabaseConfigured, type CloudStatus } from '../services/supabase.service'
import { KEYS, loadJson, saveJson } from '../utils/storage'

import { SupabaseContext, type SyncContextValue } from './supabase-context'

export function SupabaseProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [user, setUser] = useState<User | null>(null)
  const [status, setStatus] = useState<CloudStatus>(supabaseConfigured ? 'connecting' : 'local')
  const [realtimeConnected, setRealtimeConnected] = useState(false)
  const [cloudSyncEnabled, setCloudSyncEnabled] = useState(() => loadJson<boolean>(KEYS.cloudSyncConsent, false))
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(() => loadJson<number | null>(KEYS.lastSync, null))
  const channelRef = useRef<ReturnType<NonNullable<typeof supabase>['channel']> | null>(null)
  const realtimeConnectedRef = useRef(false)

  const applyCloudChecklist = useCallback(async () => {
    if (!supabase || !user) return
    const { data, error } = await supabase
      .from('checklist_items')
      .select('id,title,category,completed,is_custom')
      .eq('user_id', user.id)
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

  const syncChecklist = useCallback(async (
    items: Array<{ id: string; category: string; title: string; done: boolean; custom?: boolean }>,
  ) => {
    if (!supabase || !user || !cloudSyncEnabled) return
    setStatus('syncing')
    try {
      const { error: upsertError } = await supabase.from('checklist_items').upsert(items.map(item => ({
        id: item.id,
        user_id: user.id,
        title: item.title,
        category: item.category,
        completed: item.done,
        is_custom: Boolean(item.custom),
        updated_at: new Date().toISOString(),
      })), { onConflict: 'id' })
      if (upsertError) throw upsertError
      const { data: remoteItems, error: remoteItemsError } = await supabase
        .from('checklist_items')
        .select('id')
        .eq('user_id', user.id)
      if (remoteItemsError) throw remoteItemsError
      const localIds = new Set(items.map(item => item.id))
      const removedIds = (remoteItems ?? []).map(item => item.id).filter(id => !localIds.has(id))
      if (removedIds.length) {
        const { error: deleteError } = await supabase
          .from('checklist_items')
          .delete()
          .in('id', removedIds)
          .eq('user_id', user.id)
        if (deleteError) throw deleteError
      }
      await applyCloudChecklist()
      setStatus(!navigator.onLine ? 'offline' : realtimeConnectedRef.current ? 'live' : 'connecting')
      const now = Date.now()
      setLastSyncedAt(now)
      saveJson(KEYS.lastSync, now)
    } catch {
      setStatus('sync_failed')
    }
  }, [applyCloudChecklist, cloudSyncEnabled, user])

  const syncNow = useCallback(async () => {
    if (!supabase || !user) return
    if (!cloudSyncEnabled) return
    setStatus('syncing')
    try {
      const preferences = loadJson<unknown>(KEYS.prefs, null)
      if (preferences) {
        const preferencesRecord = preferences as Record<string, unknown>
        const { error } = await supabase.from('user_preferences').upsert({
          user_id: user.id,
          theme: preferencesRecord.theme ?? 'dark',
          temperature_unit: preferencesRecord.unit ?? 'celsius',
          selected_city: preferencesRecord.city ?? null,
          reduced_motion: preferencesRecord.reduced ?? false,
          updated_at: new Date().toISOString(),
        }, { onConflict: 'user_id' })
        if (error) throw error
      }
      const checklist = loadJson<Array<{ id: string; category: string; title: string; done: boolean; custom?: boolean }>>(KEYS.checklist, [])
      if (checklist.length) {
        const { error } = await supabase.from('checklist_items').upsert(checklist.map(item => ({
          id: item.id,
          user_id: user.id,
          title: item.title,
          category: item.category,
          completed: item.done,
          is_custom: Boolean(item.custom),
          updated_at: new Date().toISOString(),
        })), { onConflict: 'id' })
        if (error) throw error
      }
      const { data: cloudChecklist, error } = await supabase
        .from('checklist_items')
        .select('id,title,category,completed,is_custom')
        .eq('user_id', user.id)
      if (error) throw error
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

      const localPlan = loadJson<{ activity: string; items: Array<{ id: string; title: string; detail: string; done: boolean }>; createdAt: string; city?: string; weatherTimestamp?: string | null; riskLevel?: string } | null>(KEYS.plan, null)
      if (localPlan) {
        const { data: existingPlans, error: existingPlansError } = await supabase
          .from('preparedness_plans')
          .select('id')
          .eq('user_id', user.id)
          .eq('activity_type', localPlan.activity)
          .limit(1)
        if (existingPlansError) throw existingPlansError
        const planId = existingPlans?.[0]?.id ?? crypto.randomUUID()
        const { error: planError } = await supabase.from('preparedness_plans').upsert({
          id: planId,
          user_id: user.id,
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
      }

      const sosHistory = loadJson<Array<{ id: string; type: string; created: string }>>(KEYS.sos, [])
      if (sosHistory.length) {
        const { error } = await supabase.from('sos_simulations').upsert(sosHistory.map(item => ({
          id: item.id,
          user_id: user.id,
          simulation_type: item.type,
          simulation_status: 'completed',
          is_demo: true,
          created_at: item.created,
        })), { onConflict: 'id' })
        if (error) throw error
      }

      const incidents = loadJson<Array<{ id: string; category: string; location: string; status: string; created: string }>>(KEYS.incidents, [])
      if (incidents.length) {
        const { error } = await supabase.from('community_demo_incidents').upsert(incidents.map(item => ({
          id: item.id,
          user_id: user.id,
          category: item.category,
          fictional_location: item.location,
          simulated_status: (['Simulated','Monitoring','Resolved','Closed'].includes(item.status) ? item.status : 'Simulated') as 'Simulated' | 'Monitoring' | 'Resolved' | 'Closed',
          is_demo: true,
          created_at: item.created,
          updated_at: new Date().toISOString(),
        })), { onConflict: 'id' })
        if (error) throw error
      }
      const now = Date.now()
      setLastSyncedAt(now)
      saveJson(KEYS.lastSync, now)
      setStatus(!navigator.onLine ? 'offline' : realtimeConnectedRef.current ? 'live' : 'connecting')
    } catch {
      setStatus('sync_failed')
    }
  }, [cloudSyncEnabled, user])

  const updateCloudSyncConsent = useCallback((enabled: boolean) => {
    saveJson(KEYS.cloudSyncConsent, enabled)
    setCloudSyncEnabled(enabled)
  }, [])

  useEffect(() => {
    if (!supabase) return
    let active = true
    supabase.auth.getSession().then(({ data }) => {
      if (!active) return
      setSession(data.session)
      setUser(data.session?.user ?? null)
      realtimeConnectedRef.current = false
      setRealtimeConnected(false)
      setStatus(data.session ? 'offline' : 'local')
      if (data.session && cloudSyncEnabled) {
        void syncNow()
      }
    })
    const { data } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession)
      setUser(nextSession?.user ?? null)
      realtimeConnectedRef.current = false
      setRealtimeConnected(false)
      setStatus(nextSession ? 'connecting' : 'local')
    })
    return () => {
      active = false
      data.subscription.unsubscribe()
    }
  }, [cloudSyncEnabled, syncNow])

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
      .on('postgres_changes', { event: '*', schema: 'public', table: 'preparedness_plans', filter: `user_id=eq.${user.id}` }, () => void syncNow())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'preparedness_plan_items' }, () => void syncNow())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'user_notifications', filter: `user_id=eq.${user.id}` }, () => void syncNow())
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
  }, [applyCloudChecklist, cloudSyncEnabled, user, syncNow])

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
    if (!user || !cloudSyncEnabled) return
    void syncNow()
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') void syncNow()
    }, 15_000)
    return () => window.clearInterval(interval)
  }, [cloudSyncEnabled, user, syncNow])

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
    const { error } = await supabase.auth.signOut()
    if (!error) {
      updateCloudSyncConsent(false)
      setStatus('local')
    }
    return error?.message ?? null
  }, [updateCloudSyncConsent])

  const deleteCloudData = useCallback(async () => {
    if (!supabase || !user) return 'No authenticated Supabase account.'
    setStatus('syncing')
    try {
      const tables = ['user_notifications', 'sos_simulations', 'community_demo_incidents', 'preparedness_plans', 'checklist_items', 'user_preferences']
      for (const table of tables) {
        const { error } = await supabase.from(table).delete().eq('user_id', user.id)
        if (error) throw error
      }
      setStatus('live')
      return null
    } catch (error) {
      setStatus('sync_failed')
      return error instanceof Error ? error.message : 'Cloud deletion failed.'
    }
  }, [user])

  const value = useMemo<SyncContextValue>(() => ({
    configured: supabaseConfigured,
    user,
    session,
    status,
    realtimeConnected,
    cloudSyncEnabled,
    lastSyncedAt,
    updateCloudSyncConsent,
    signIn,
    signInWithPassword,
    signUp,
    requestPasswordReset,
    updatePassword,
    signOut,
    syncNow,
    syncChecklist,
    deleteCloudData,
  }), [user, session, status, realtimeConnected, cloudSyncEnabled, lastSyncedAt, updateCloudSyncConsent, signIn, signInWithPassword, signUp, requestPasswordReset, updatePassword, signOut, syncNow, syncChecklist, deleteCloudData])

  return <SupabaseContext.Provider value={value}>{children}</SupabaseContext.Provider>
}
