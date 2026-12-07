import { useEffect, useRef, useState } from 'react'
import { Map as MapLibreMap, Marker, NavigationControl, ScaleControl, setWorkerUrl } from 'maplibre-gl'
import type { City } from '../types'
import type { Facility, FacilityCategory } from './SafetyMap'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import 'maplibre-gl/dist/maplibre-gl.css'

setWorkerUrl(workerUrl)

const categoryColors: Record<FacilityCategory, string> = {
  hospital: '#ef4444',
  clinic: '#8b5cf6',
  pharmacy: '#22c55e',
  fire_station: '#f59e0b',
  police: '#38bdf8',
}

function hasWebGL2() {
  try {
    return Boolean(document.createElement('canvas').getContext('webgl2'))
  } catch {
    return false
  }
}

type Props = {
  city: City
  facilities: Facility[]
  selectedFacility: Facility | null
  userLocation: { latitude: number; longitude: number; accuracy: number } | null
  pendingPosition: { latitude: number; longitude: number } | null
  fullscreen: boolean
  recenterKey: number
  onFacilitySelect: (facility: Facility) => void
  onMapSelect: (latitude: number, longitude: number) => void
  onUnavailable: (message: string) => void
}

export default function SafetyMap3D({
  city,
  facilities,
  selectedFacility,
  userLocation,
  pendingPosition,
  fullscreen,
  recenterKey,
  onFacilitySelect,
  onMapSelect,
  onUnavailable,
}: Props) {
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<MapLibreMap | null>(null)
  const markersRef = useRef<Marker[]>([])
  const [mapLoaded, setMapLoaded] = useState(false)
  const callbacksRef = useRef({ onFacilitySelect, onMapSelect, onUnavailable })
  callbacksRef.current = { onFacilitySelect, onMapSelect, onUnavailable }

  useEffect(() => {
    if (!containerRef.current) return
    if (!hasWebGL2()) {
      callbacksRef.current.onUnavailable('3D maps require WebGL support. The 2D safety map remains available.')
      return
    }

    let map: MapLibreMap
    try {
      map = new MapLibreMap({
        container: containerRef.current,
        style: 'https://tiles.openfreemap.org/styles/liberty',
        center: [city.longitude, city.latitude],
        zoom: 11,
        pitch: 58,
        maxPitch: 75,
      })
    } catch {
      callbacksRef.current.onUnavailable('3D map initialization failed. The 2D safety map remains available.')
      return
    }
    mapRef.current = map
    map.addControl(new NavigationControl({ visualizePitch: true }), 'top-right')
    map.addControl(new ScaleControl({ unit: 'metric' }), 'bottom-left')
    map.on('click', event => callbacksRef.current.onMapSelect(event.lngLat.lat, event.lngLat.lng))
    map.once('load', () => {
      try {
        map.addSource('frostguard-terrain', {
          type: 'raster-dem',
          url: 'https://tiles.mapterhorn.com/tilejson.json',
          tileSize: 512,
          encoding: 'terrarium',
          attribution: 'Elevation data: <a href="https://mapterhorn.com/attribution" target="_blank" rel="noreferrer">Mapterhorn</a>',
        })
        map.setTerrain({ source: 'frostguard-terrain', exaggeration: 1 })
        map.addLayer({
          id: 'frostguard-terrain-hillshade',
          source: 'frostguard-terrain',
          type: 'hillshade',
          paint: { 'hillshade-exaggeration': 0.35 },
        }, map.getStyle().layers.find(layer => layer.id === 'building')?.id)
        setMapLoaded(true)
      } catch {
        callbacksRef.current.onUnavailable('3D terrain data could not be initialized. The 2D safety map remains available.')
      }
    })
    map.on('error', event => {
      if (event.error && (!map.isStyleLoaded() || event.error.message.includes('tiles.mapterhorn.com'))) {
        callbacksRef.current.onUnavailable('The 3D map style could not be loaded. The 2D safety map remains available.')
      }
    })

    return () => {
      markersRef.current.forEach(marker => marker.remove())
      markersRef.current = []
      map.remove()
      mapRef.current = null
    }
  }, [])

  useEffect(() => {
    mapRef.current?.easeTo({ center: [city.longitude, city.latitude], duration: 500 })
  }, [city.latitude, city.longitude])

  useEffect(() => {
    mapRef.current?.easeTo({ center: [city.longitude, city.latitude], zoom: 11, duration: 500 })
  }, [recenterKey])

  useEffect(() => {
    mapRef.current?.resize()
  }, [fullscreen])

  useEffect(() => {
    const map = mapRef.current
    if (!map?.isStyleLoaded()) return
    markersRef.current.forEach(marker => marker.remove())
    markersRef.current = []

    const cityMarker = document.createElement('div')
    cityMarker.className = 'maplibre-city-marker'
    cityMarker.setAttribute('aria-label', `${city.name} selected location`)
    markersRef.current.push(new Marker({ element: cityMarker, anchor: 'center' }).setLngLat([city.longitude, city.latitude]).addTo(map))

    for (const facility of facilities) {
      const element = document.createElement('button')
      element.type = 'button'
      element.className = `maplibre-facility-marker${facility.id === selectedFacility?.id ? ' selected' : ''}`
      element.style.backgroundColor = categoryColors[facility.category]
      element.setAttribute('aria-label', `Select ${facility.name}`)
      element.title = facility.name
      element.textContent = facility.category === 'pharmacy' ? 'P' : facility.category === 'hospital' ? 'H' : facility.category === 'clinic' ? 'C' : facility.category === 'fire_station' ? 'F' : '!'
      element.addEventListener('click', event => {
        event.stopPropagation()
        callbacksRef.current.onFacilitySelect(facility)
      })
      markersRef.current.push(new Marker({ element, anchor: 'bottom' }).setLngLat([facility.longitude, facility.latitude]).addTo(map))
    }

    if (userLocation) {
      const element = document.createElement('div')
      element.className = 'maplibre-user-marker'
      element.title = `Your GPS position, accuracy ${Math.round(userLocation.accuracy)} meters`
      markersRef.current.push(new Marker({ element, anchor: 'center' }).setLngLat([userLocation.longitude, userLocation.latitude]).addTo(map))
    }

    if (pendingPosition) {
      const element = document.createElement('div')
      element.className = 'maplibre-pending-marker'
      element.title = 'Map position pending application'
      markersRef.current.push(new Marker({ element, anchor: 'center' }).setLngLat([pendingPosition.longitude, pendingPosition.latitude]).addTo(map))
    }
  }, [city, facilities, mapLoaded, pendingPosition, selectedFacility, userLocation])

  useEffect(() => {
    if (selectedFacility) mapRef.current?.easeTo({ center: [selectedFacility.longitude, selectedFacility.latitude], zoom: 15, duration: 500 })
  }, [selectedFacility])

  if (!hasWebGL2()) {
    return <div className="map-3d-unavailable" role="status">WebGL is unavailable. Switch to the 2D safety map.</div>
  }
  return <div ref={containerRef} className="maplibre-map" aria-label="Interactive 3D terrain and building map" />
}
