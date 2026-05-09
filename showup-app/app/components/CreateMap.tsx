"use client"
import { MapContainer, TileLayer, Marker, useMapEvents } from 'react-leaflet'
import 'leaflet/dist/leaflet.css'
import L from 'leaflet'

const pinIcon = L.divIcon({
    html: `<div style="background:linear-gradient(135deg,#ec4899,#f97316);border-radius:50% 50% 50% 0;transform:rotate(-45deg);width:40px;height:40px;display:flex;align-items:center;justify-content:center;box-shadow:0 4px 12px rgba(236,72,153,0.4);border:2px solid white;">
        <span style="transform:rotate(45deg);font-size:18px;">📍</span>
    </div>`,
    className: '',
    iconSize: [40, 40],
    iconAnchor: [20, 40],
})

function LocationPicker({ onPick }: { onPick: (lat: number, lng: number) => void }) {
    useMapEvents({
        click(e) { onPick(e.latlng.lat, e.latlng.lng) }
    })
    return null
}

interface CreateMapProps {
    lat: number | null
    lng: number | null
    onPick: (lat: number, lng: number) => void
}

export default function CreateMap({ lat, lng, onPick }: CreateMapProps) {
    return (
        <div className="rounded-2xl overflow-hidden shadow-md" style={{ height: '280px' }}>
            <MapContainer center={[45.7489, 21.2087]} zoom={13} style={{ height: '100%', width: '100%' }}>
                <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
                <LocationPicker onPick={onPick} />
                {lat && lng && (
                    <Marker position={[lat, lng]} icon={pinIcon} />
                )}
            </MapContainer>
        </div>
    )
}