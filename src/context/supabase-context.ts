import { createContext } from 'react'
import type { Session, User } from '@supabase/supabase-js'
import type { CloudStatus } from '../services/supabase.service'

export type SyncContextValue = {
  configured: boolean
  user: User | null
  session: Session | null
  status: CloudStatus
  lastSyncedAt: number | null
  signIn: (email: string) => Promise<string | null>
  signOut: () => Promise<string | null>
  syncNow: () => Promise<void>
  syncChecklist: (items: Array<{ id: string; category: string; title: string; done: boolean; custom?: boolean }>) => Promise<void>
  deleteCloudData: () => Promise<string | null>
}

export const SupabaseContext = createContext<SyncContextValue | null>(null)
