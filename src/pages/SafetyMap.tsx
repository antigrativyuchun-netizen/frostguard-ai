import { useEffect, useState } from 'react'
import { MapContainer, TileLayer, Marker, useMap } from 'react-leaflet'
import L from 'leaflet'
import type { City } from '../types'

const markerIcon = L.divIcon({ className: 'custom-marker', html: '<div></div>', iconSize: [28,28] })
function Recenter({ city }: { city: City }) {
  const map = useMap()
  useEffect(() => { map.setView([city.latitude, city.longitude], 11) }, [city, map])
  return null
}
export default function SafetyMap({ city }: { city: City }) {
  const [userLocation, setUserLocation] = useState<{latitude:number;longitude:number}|null>(null)
  const [consentOpen,setConsentOpen]=useState(false)
  const [message,setMessage]=useState('')
  const grant=()=>navigator.geolocation?.getCurrentPosition(pos=>{setUserLocation({latitude:pos.coords.latitude,longitude:pos.coords.longitude});setConsentOpen(false);setMessage('Browser location enabled. Precise coordinates are not stored.')},()=>setMessage('Location permission was denied or unavailable.'),{enableHighAccuracy:false,timeout:10000})
  const copyLink=async()=>{if(!userLocation){setConsentOpen(true);return}await navigator.clipboard?.writeText(`https://www.openstreetmap.org/?mlat=${userLocation.latitude}&mlon=${userLocation.longitude}#map=11/${userLocation.latitude}/${userLocation.longitude}`);setMessage('Location link copied')}
  return <div><div className="page-heading"><div><p className="eyebrow">CONSENT-BASED LOCATION</p><h1>Safety map</h1></div><button className="secondary-btn" onClick={()=>setConsentOpen(true)}>Use my location</button></div>
    <div className="map-layout"><div className="map-card"><MapContainer center={[city.latitude,city.longitude]} zoom={11} scrollWheelZoom><TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"/><Recenter city={city}/><Marker position={[city.latitude,city.longitude]} icon={markerIcon}/>{userLocation&&<Marker position={[userLocation.latitude,userLocation.longitude]} icon={L.divIcon({className:'user-marker',html:'',iconSize:[18,18]})}/>}</MapContainer></div>
    <aside className="card map-panel"><div className="card-head"><div><span>SELECTED LOCATION</span><h3>{city.name}</h3></div></div><dl><div><dt>Latitude</dt><dd>{city.latitude.toFixed(4)}</dd></div><div><dt>Longitude</dt><dd>{city.longitude.toFixed(4)}</dd></div></dl><p className="small-note">Map routes are not verified for ice or flooding. Consult official road and weather notices.</p><button onClick={copyLink} className="secondary-btn">Copy location link</button>{message&&<p className="map-message">{message}</p>}</aside></div>
    {consentOpen&&<div className="modal-backdrop" role="dialog" aria-modal="true"><div className="modal"><ShieldIcon/><h2>Use your location?</h2><p>Browser geolocation obtains your coordinates and sends them to Open-Meteo and OpenStreetMap only when you use those services. Coordinates are used to center the map and are not permanently stored.</p><div className="modal-actions"><button className="secondary-btn" onClick={()=>setConsentOpen(false)}>Cancel</button><button className="primary-btn" onClick={grant}>Allow location</button></div></div></div>}
  </div>
}
function ShieldIcon(){return <div className="modal-icon">◎</div>}
