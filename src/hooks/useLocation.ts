import { useContext } from 'react'
import { LocationContext } from '../context/location-context'

export function useLocationContext() {
  const value = useContext(LocationContext)
  if (!value) throw new Error('useLocationContext must be used inside LocationProvider')
  return value
}
