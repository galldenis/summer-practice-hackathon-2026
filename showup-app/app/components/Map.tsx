"use client"
import { useEffect, useState } from 'react'
import { MapContainer, TileLayer, Marker, Popup, useMapEvents } from 'react-leaflet'
import 'leaflet/dist/leaflet.css'
import L from 'leaflet'
import { supabase } from '../../lib/supabase'

const SPORT_EMOJI: Record<string, string> = {
    "Tenis": "🎾", "Tenis de masă": "🏓", "Fotbal": "⚽", "Baschet": "🏀",
    "Handbal": "🤾", "Volei": "🏐", "Badminton": "🏸", "Alergat": "🏃", "Padel": "🎾"
}

const createSportIcon = (sport: string) => {
    const emoji = SPORT_EMOJI[sport] || '🏅'
    return L.divIcon({
        html: `<div style="background:linear-gradient(135deg,#ec4899,#f97316);border-radius:50% 50% 50% 0;transform:rotate(-45deg);width:40px;height:40px;display:flex;align-items:center;justify-content:center;box-shadow:0 4px 12px rgba(236,72,153,0.4);border:2px solid white;">
            <span style="transform:rotate(45deg);font-size:18px;">${emoji}</span>
        </div>`,
        className: '',
        iconSize: [40, 40],
        iconAnchor: [20, 40],
        popupAnchor: [0, -45]
    })
}

function MapClickHandler({ onMapClick }: { onMapClick: () => void }) {
    useMapEvents({ click() { onMapClick() } })
    return null
}

export interface Event {
    id: string
    sport_type: string
    location_name: string
    lat: number
    lng: number
    start_time: string
    max_participants: number
    price_per_person: number
    description: string
    creator_id: string
    creator_name?: string
    participants_count?: number
    participants?: { user_id: string; full_name: string }[]
}

interface MapProps {
    onEventSelect: (event: Event | null) => void
    selectedEventId?: string | null
}

export default function Map({ onEventSelect, selectedEventId }: MapProps) {
    const [events, setEvents] = useState<Event[]>([])

    useEffect(() => {
        const loadEvents = async () => {
            const { data: eventsData } = await supabase.from('events').select('*')
            if (!eventsData) return

            const enriched = await Promise.all(eventsData.map(async (event) => {
                const { data: creator } = await supabase
                    .from('profiles').select('full_name').eq('id', event.creator_id).single()

                const { data: participants } = await supabase
                    .from('event_participants').select('user_id').eq('event_id', event.id)

                const enrichedParticipants = await Promise.all((participants || []).map(async (p: any) => {
                    const { data: profile } = await supabase
                        .from('profiles').select('full_name').eq('id', p.user_id).single()
                    return { user_id: p.user_id, full_name: profile?.full_name || 'User' }
                }))

                return {
                    ...event,
                    creator_name: creator?.full_name || 'Unknown',
                    participants_count: enrichedParticipants.length,
                    participants: enrichedParticipants
                }
            }))
            setEvents(enriched)
        }
        loadEvents()
    }, [])

    return (
        <div className="rounded-3xl overflow-hidden shadow-lg" style={{ height: '500px' }}>
            <MapContainer center={[45.7489, 21.2087]} zoom={13} style={{ height: '100%', width: '100%' }}>
                <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" attribution='&copy; OpenStreetMap' />
                <MapClickHandler onMapClick={() => onEventSelect(null)} />

                {events.map(event => {
                    const isPast = Date.now() > new Date(event.start_time).getTime() + 15 * 60 * 1000
                    if (isPast) return null

                    return (
                        <Marker
                            key={event.id}
                            position={[event.lat, event.lng]}
                            icon={createSportIcon(event.sport_type)}
                            eventHandlers={{ click: () => onEventSelect(event) }}
                        >
                            <Popup maxWidth={260}>
                                <div style={{ fontFamily: 'sans-serif', minWidth: '220px' }}>
                                    <div style={{ background: 'linear-gradient(135deg,#ec4899,#f97316)', margin: '-12px -12px 12px -12px', padding: '14px', borderRadius: '8px 8px 0 0' }}>
                                        <div style={{ fontSize: '24px', marginBottom: '2px' }}>{SPORT_EMOJI[event.sport_type] || '🏅'}</div>
                                        <div style={{ color: 'white', fontWeight: '900', fontSize: '15px', textTransform: 'uppercase' }}>{event.sport_type}</div>
                                        <div style={{ color: 'rgba(255,255,255,0.8)', fontSize: '11px' }}>📍 {event.location_name}</div>
                                    </div>
                                    <div style={{ textAlign: 'center', padding: '12px 0 4px', fontSize: '11px', color: '#94a3b8', fontWeight: 'bold' }}>
                                        📅 {new Date(event.start_time).toLocaleDateString('ro-RO')} • {new Date(event.start_time).toLocaleTimeString('ro-RO', { hour: '2-digit', minute: '2-digit' })}
                                    </div>
                                    <div style={{ textAlign: 'center', fontSize: '11px', color: '#94a3b8', fontWeight: 'bold', paddingBottom: '8px' }}>
                                        💰 {event.price_per_person > 0 ? `${event.price_per_person} RON` : 'Gratuit'}
                                    </div>
                                    <div style={{ textAlign: 'center', fontSize: '11px', color: '#ec4899', fontWeight: '900', paddingBottom: '4px' }}>
                                        👇 Apasă pentru detalii & join
                                    </div>
                                </div>
                            </Popup>
                        </Marker>
                    )
                })}
            </MapContainer>
        </div>
    )
}