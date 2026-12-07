import { useContext } from 'react'
import { SupabaseContext } from '../context/supabase-context'

export function useSupabaseSync() {
  const value = useContext(SupabaseContext)
  if (!value) throw new Error('useSupabaseSync must be used inside SupabaseProvider')
  return value
}
