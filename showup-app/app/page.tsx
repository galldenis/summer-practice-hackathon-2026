"use client"
import dynamic from 'next/dynamic'
import Link from 'next/link'
import { useEffect, useState, useRef } from 'react'
import { supabase } from '../lib/supabase'
import { User } from '@supabase/supabase-js'
import { Event } from './components/Map'

const SPORT_EMOJI: Record<string, string> = {
    "Tenis": "🎾", "Tenis de masă": "🏓", "Fotbal": "⚽", "Baschet": "🏀",
    "Handbal": "🤾", "Volei": "🏐", "Badminton": "🏸", "Alergat": "🏃", "Padel": "🎾"
}

interface Notification {
    id: string
    event_id: string
    message: string
    is_read: boolean
    created_at: string
}

const Map = dynamic(() => import('./components/Map'), {
    ssr: false,
    loading: () => <div className="h-[500px] w-full animate-pulse bg-gray-100 rounded-3xl" />
})

const addSportPoint = async (userId: string, sportType: string) => {
    const { data: existing } = await supabase
        .from('sport_points').select('id, points')
        .eq('user_id', userId).eq('sport_type', sportType).single()

    if (existing) {
        await supabase.from('sport_points')
            .update({ points: existing.points + 1 }).eq('id', existing.id)
    } else {
        await supabase.from('sport_points')
            .insert({ user_id: userId, sport_type: sportType, points: 1 })
    }
}

export default function Home() {
    const [user, setUser] = useState<User | null>(null)
    const [userProfile, setUserProfile] = useState<{ full_name: string } | null>(null)
    const [selectedEvent, setSelectedEvent] = useState<Event | null>(null)
    const [joinedEvents, setJoinedEvents] = useState<string[]>([])
    const [notifications, setNotifications] = useState<Notification[]>([])
    const [showNotifications, setShowNotifications] = useState(false)
    const notifRef = useRef<HTMLDivElement>(null)

    useEffect(() => {
        supabase.auth.getUser().then(async ({ data }) => {
            setUser(data.user)
            if (data.user) {
                const { data: profile } = await supabase
                    .from('profiles').select('full_name').eq('id', data.user.id).single()
                setUserProfile(profile)

                const { data: joins } = await supabase
                    .from('event_participants').select('event_id').eq('user_id', data.user.id)
                const { data: created } = await supabase
                    .from('events').select('id').eq('creator_id', data.user.id)
                const joinedIds = joins?.map(j => j.event_id) || []
                const createdIds = created?.map(e => e.id) || []
                setJoinedEvents([...new Set([...joinedIds, ...createdIds])])

                loadNotifications(data.user.id)
            }
        })
    }, [])

    useEffect(() => {
        const handleClick = (e: MouseEvent) => {
            if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
                setShowNotifications(false)
            }
        }
        document.addEventListener('mousedown', handleClick)
        return () => document.removeEventListener('mousedown', handleClick)
    }, [])

    const loadNotifications = async (userId: string) => {
        const { data } = await supabase
            .from('notifications')
            .select('*')
            .eq('user_id', userId)
            .order('created_at', { ascending: false })
            .limit(20)
        setNotifications(data || [])
    }

    const markAsRead = async (notifId: string) => {
        await supabase.from('notifications').update({ is_read: true }).eq('id', notifId)
        setNotifications(prev => prev.map(n => n.id === notifId ? { ...n, is_read: true } : n))
    }

    const deleteNotification = async (notifId: string) => {
        await supabase.from('notifications').delete().eq('id', notifId)
        setNotifications(prev => prev.filter(n => n.id !== notifId))
    }

    const handleJoinFromNotif = async (notif: Notification) => {
        if (!user) return
        await markAsRead(notif.id)

        const { data: existing } = await supabase
            .from('event_participants').select('id')
            .eq('event_id', notif.event_id).eq('user_id', user.id)
        if (existing && existing.length > 0) {
            alert('Ești deja înscris!')
            return
        }

        const { data: eventData } = await supabase
            .from('events').select('sport_type').eq('id', notif.event_id).single()

        const { error } = await supabase.from('event_participants').insert({
            event_id: notif.event_id,
            user_id: user.id
        })
        if (!error) {
            if (eventData) await addSportPoint(user.id, eventData.sport_type)
            setJoinedEvents(prev => [...prev, notif.event_id])
            setShowNotifications(false)
            alert('✅ Te-ai înscris cu succes!')
        }
    }

    const unreadCount = notifications.filter(n => !n.is_read).length

    const refreshEventParticipants = async (eventId: string) => {
        const { data: participants } = await supabase
            .from('event_participants')
            .select('user_id')
            .eq('event_id', eventId)

        if (!participants) return

        const enriched = await Promise.all(participants.map(async (p) => {
            const { data: profile } = await supabase
                .from('profiles').select('full_name').eq('id', p.user_id).single()
            return {
                user_id: p.user_id,
                full_name: profile?.full_name || 'User'
            }
        }))

        setSelectedEvent(prev => prev ? {
            ...prev,
            participants_count: enriched.length,
            participants: enriched
        } : prev)
    }

    const handleJoin = async () => {
        if (!selectedEvent || !user) { window.location.href = '/auth'; return }
        if ((selectedEvent.participants_count || 0) >= selectedEvent.max_participants) { alert('Evenimentul e plin!'); return }

        const { data: existing } = await supabase
            .from('event_participants').select('id')
            .eq('event_id', selectedEvent.id).eq('user_id', user.id).single()
        if (existing) { alert('Ești deja înscris!'); return }

        const { error } = await supabase.from('event_participants').insert({
            event_id: selectedEvent.id,
            user_id: user.id
        })
        if (error) { alert('Eroare: ' + error.message); return }

        await addSportPoint(user.id, selectedEvent.sport_type)
        await refreshEventParticipants(selectedEvent.id)
        setJoinedEvents(prev => [...prev, selectedEvent.id])
    }

    const handleUnjoin = async () => {
        if (!selectedEvent || !user) return
        await supabase.from('event_participants')
            .delete().eq('event_id', selectedEvent.id).eq('user_id', user.id)

        await refreshEventParticipants(selectedEvent.id)
        setJoinedEvents(prev => prev.filter(id => id !== selectedEvent.id))
    }

    const isJoined = selectedEvent ? joinedEvents.includes(selectedEvent.id) : false
    const isCreator = selectedEvent ? selectedEvent.creator_id === user?.id : false
    const isParticipating = isJoined || isCreator

    return (
        <main className="flex min-h-screen flex-col bg-slate-50 font-sans pb-24">
            {showNotifications && (
                <div
                    ref={notifRef}
                    style={{ position: 'fixed', top: '80px', right: '16px', zIndex: 9999, width: '320px' }}
                    className="bg-white rounded-3xl shadow-2xl border border-gray-100 overflow-hidden"
                >
                    <div className="bg-gradient-to-r from-pink-500 to-orange-500 px-4 py-3 flex items-center justify-between">
                        <p className="text-white font-black text-sm uppercase tracking-widest">Notificări</p>
                        <button onClick={() => setShowNotifications(false)}
                                className="w-6 h-6 bg-white/20 rounded-full flex items-center justify-center text-white font-black text-xs hover:bg-white/30">
                            ✕
                        </button>
                    </div>

                    <div style={{ maxHeight: '60vh', overflowY: 'auto' }}>
                        {notifications.length === 0 ? (
                            <div className="text-center py-8">
                                <p className="text-2xl mb-2">🔕</p>
                                <p className="text-gray-400 text-xs font-black uppercase">Nicio notificare</p>
                            </div>
                        ) : (
                            notifications.map(notif => (
                                <div key={notif.id}
                                     className={`px-4 py-3 border-b border-gray-50 ${!notif.is_read ? 'bg-pink-50' : 'bg-white'}`}>
                                    <div className="flex items-start gap-3">
                                        <div className="w-8 h-8 rounded-full bg-gradient-to-br from-pink-400 to-orange-400 flex items-center justify-center flex-shrink-0 mt-0.5">
                                            <span className="text-white text-xs">⚡</span>
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <p className="text-xs text-gray-700 font-medium leading-relaxed">{notif.message}</p>
                                            <p className="text-[10px] text-gray-400 mt-1">
                                                {new Date(notif.created_at).toLocaleDateString('ro-RO')} • {new Date(notif.created_at).toLocaleTimeString('ro-RO', { hour: '2-digit', minute: '2-digit' })}
                                            </p>
                                            <div className="flex gap-2 mt-2 flex-wrap">
                                                {joinedEvents.includes(notif.event_id) ? (
                                                    <span className="text-[10px] font-black text-green-500 uppercase">✅ Înscris</span>
                                                ) : (
                                                    <button
                                                        onClick={() => handleJoinFromNotif(notif)}
                                                        className="px-3 py-1.5 bg-gradient-to-r from-pink-500 to-orange-500 text-white rounded-full text-[10px] font-black uppercase tracking-widest active:scale-95 transition-all">
                                                        ⚡ Mă bag!
                                                    </button>
                                                )}
                                                <button
                                                    onClick={() => deleteNotification(notif.id)}
                                                    className="px-3 py-1.5 bg-gray-100 text-gray-400 rounded-full text-[10px] font-black uppercase hover:bg-red-50 hover:text-red-400 transition-all">
                                                    ✕ Șterge
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                </div>
            )}

            <header className="flex items-center justify-between p-6 bg-gradient-to-r from-pink-500 to-orange-500 text-white shadow-xl sticky top-0 z-50">
                <div className="flex flex-col">
                    <span className="text-2xl font-black italic tracking-tighter leading-none">ShowUp</span>
                    <span className="text-[10px] font-bold uppercase tracking-widest opacity-80">Timișoara</span>
                </div>

                <div className="flex items-center gap-3">
                    {user && (
                        <div className="relative">
                            <button
                                onClick={() => {
                                    setShowNotifications(v => !v)
                                    if (!showNotifications && user) loadNotifications(user.id)
                                }}
                                className="relative w-10 h-10 rounded-full bg-white/20 flex items-center justify-center hover:bg-white/30 transition-all">
                                <span className="text-lg">🔔</span>
                                {unreadCount > 0 && (
                                    <div className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 rounded-full flex items-center justify-center shadow-lg">
                                        <span className="text-white text-[10px] font-black">{unreadCount > 9 ? '9+' : unreadCount}</span>
                                    </div>
                                )}
                            </button>
                        </div>
                    )}

                    {user ? (
                        <Link href="/profile">
                            <div className="w-10 h-10 rounded-full bg-white flex items-center justify-center shadow-md hover:scale-105 transition-transform cursor-pointer">
                                <span className="text-pink-500 font-black text-sm">{user.email?.charAt(0).toUpperCase()}</span>
                            </div>
                        </Link>
                    ) : (
                        <Link href="/auth">
                            <button className="bg-white text-pink-500 px-6 py-2 rounded-full font-black text-xs shadow-md hover:scale-105 transition-transform active:scale-95 uppercase">
                                JOIN / LOGIN
                            </button>
                        </Link>
                    )}
                </div>
            </header>

            <section className="p-5 flex-1">
                <div className="mb-6">
                    <h2 className="text-3xl font-black text-gray-900 tracking-tight italic uppercase">Meciuri Live 🏟️</h2>
                    <p className="text-gray-400 text-sm font-bold uppercase tracking-wide">Găsește echipa, intră în joc!</p>
                </div>

                <Map onEventSelect={setSelectedEvent} selectedEventId={selectedEvent?.id} />

                {selectedEvent ? (
                    <div className="mt-6 bg-white rounded-3xl shadow-xl border border-gray-100 overflow-hidden animate-in slide-in-from-bottom-4 duration-300">
                        <div className="bg-gradient-to-r from-pink-500 to-orange-500 p-5 flex items-center justify-between">
                            <div className="flex items-center gap-3">
                                <span className="text-3xl">{SPORT_EMOJI[selectedEvent.sport_type] || '🏅'}</span>
                                <div>
                                    <p className="font-black text-white uppercase italic text-lg">{selectedEvent.sport_type}</p>
                                    <p className="text-white/70 text-xs font-bold">📍 {selectedEvent.location_name}</p>
                                </div>
                            </div>
                            <button onClick={() => setSelectedEvent(null)}
                                    className="w-8 h-8 bg-white/20 rounded-full flex items-center justify-center text-white font-black hover:bg-white/30 transition-all">
                                ✕
                            </button>
                        </div>

                        <div className="p-5">
                            <div className="grid grid-cols-3 gap-3 mb-5">
                                <div className="bg-gray-50 rounded-2xl p-3 text-center">
                                    <div className="text-lg">📅</div>
                                    <div className="text-[10px] text-gray-400 font-black uppercase">Data</div>
                                    <div className="text-xs font-black text-gray-800">{new Date(selectedEvent.start_time).toLocaleDateString('ro-RO')}</div>
                                    <div className="text-[10px] text-gray-500">{new Date(selectedEvent.start_time).toLocaleTimeString('ro-RO', { hour: '2-digit', minute: '2-digit' })}</div>
                                </div>
                                <div className="bg-gray-50 rounded-2xl p-3 text-center">
                                    <div className="text-lg">💰</div>
                                    <div className="text-[10px] text-gray-400 font-black uppercase">Cost</div>
                                    <div className="text-xs font-black text-gray-800">{selectedEvent.price_per_person > 0 ? `${selectedEvent.price_per_person} RON` : 'Gratuit'}</div>
                                </div>
                                <div className="bg-gray-50 rounded-2xl p-3 text-center">
                                    <div className="text-lg">👥</div>
                                    <div className="text-[10px] text-gray-400 font-black uppercase">Locuri</div>
                                    <div className="text-xs font-black text-gray-800">{selectedEvent.participants_count}/{selectedEvent.max_participants}</div>
                                </div>
                            </div>

                            <div className="mb-5">
                                <div className="bg-pink-100 rounded-full h-2">
                                    <div className="bg-gradient-to-r from-pink-500 to-orange-500 h-2 rounded-full transition-all"
                                         style={{ width: `${Math.min(((selectedEvent.participants_count || 0) / selectedEvent.max_participants) * 100, 100)}%` }} />
                                </div>
                            </div>

                            {selectedEvent.description && (
                                <div className="mb-5 p-4 bg-gray-50 rounded-2xl">
                                    <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">Descriere</p>
                                    <p className="text-sm text-gray-600 font-medium leading-relaxed">{selectedEvent.description}</p>
                                </div>
                            )}

                            <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-3">Participanți</p>

                            <Link href={`/profile/${selectedEvent.creator_id}`}>
                                <div className="flex items-center gap-3 mb-2 p-2 rounded-2xl hover:bg-orange-50 transition-all">
                                    <div className="w-9 h-9 rounded-full bg-gradient-to-br from-yellow-400 to-orange-500 flex items-center justify-center shadow flex-shrink-0">
                                        <span className="text-white font-black text-sm">{selectedEvent.creator_name?.charAt(0).toUpperCase()}</span>
                                    </div>
                                    <div className="flex-1">
                                        <p className="font-black text-gray-800 text-xs uppercase">{selectedEvent.creator_name}</p>
                                        <p className="text-[10px] text-gray-400 font-bold">Organizator</p>
                                    </div>
                                    <span className="text-lg">👑</span>
                                </div>
                            </Link>

                            {selectedEvent.participants
                                ?.filter(p => p.user_id !== selectedEvent.creator_id)
                                .map(p => (
                                    <Link key={p.user_id} href={`/profile/${p.user_id}`}>
                                        <div className="flex items-center gap-3 mb-2 p-2 rounded-2xl hover:bg-pink-50 transition-all">
                                            <div className="w-9 h-9 rounded-full bg-gradient-to-br from-pink-400 to-orange-400 flex items-center justify-center shadow flex-shrink-0">
                                                <span className="text-white font-black text-sm">{p.full_name?.charAt(0).toUpperCase()}</span>
                                            </div>
                                            <div className="flex-1">
                                                <p className="font-black text-gray-800 text-xs uppercase">{p.full_name}</p>
                                                <p className="text-[10px] text-gray-400 font-bold">Participant</p>
                                            </div>
                                            <span className="text-lg">⚡</span>
                                        </div>
                                    </Link>
                                ))}

                            {Array.from({ length: Math.max(0, selectedEvent.max_participants - (selectedEvent.participants_count || 0)) }).map((_, i) => (
                                <div key={i} className="flex items-center gap-3 mb-2 p-2 rounded-2xl border-2 border-dashed border-gray-100">
                                    <div className="w-9 h-9 rounded-full bg-gray-100 flex items-center justify-center flex-shrink-0">
                                        <span className="text-gray-300 text-lg">+</span>
                                    </div>
                                    <p className="text-gray-300 text-xs font-black uppercase">Loc liber</p>
                                </div>
                            ))}

                            <div className="mt-4 flex gap-2">
                                {(() => {
                                    const isPast = Date.now() > new Date(selectedEvent.start_time).getTime() + 15 * 60 * 1000

                                    if (isPast) return (
                                        <div className="flex-1 py-3 bg-gray-100 text-gray-400 rounded-full font-black text-xs uppercase tracking-widest text-center">
                                            ⏱️ Eveniment încheiat
                                        </div>
                                    )

                                    if (isParticipating) return (
                                        <>
                                            <Link href={`/chat/${selectedEvent.id}`} className="flex-1">
                                                <button className="w-full py-3 bg-gradient-to-r from-pink-500 to-orange-500 text-white rounded-full font-black text-xs uppercase tracking-widest">
                                                    💬 Chat Grup
                                                </button>
                                            </Link>
                                            {!isCreator && (
                                                <button onClick={handleUnjoin}
                                                        className="px-4 py-3 bg-red-50 text-red-400 rounded-full font-black text-xs uppercase border-2 border-red-100">
                                                    ✕ Unjoin
                                                </button>
                                            )}
                                        </>
                                    )

                                    return (
                                        <button onClick={handleJoin}
                                                className="flex-1 py-3 bg-gradient-to-r from-pink-500 to-orange-500 text-white rounded-full font-black text-xs uppercase tracking-widest">
                                            {(selectedEvent.participants_count || 0) >= selectedEvent.max_participants ? '🔒 Plin' : '⚡ Join Event'}
                                        </button>
                                    )
                                })()}
                            </div>
                        </div>
                    </div>
                ) : (
                    <div className="mt-6 text-center py-8">
                        <p className="text-4xl mb-3">📍</p>
                        <p className="text-gray-400 font-black text-xs uppercase tracking-widest">Apasă pe un marker pentru detalii</p>
                    </div>
                )}
            </section>

            <nav className="fixed bottom-0 w-full bg-white/90 backdrop-blur-xl border-t border-gray-100 flex justify-around py-4 z-50 shadow-2xl">
                <Link href="/" className="text-pink-500 flex flex-col items-center gap-1 transition-all">
                    <div className="w-1.5 h-1.5 bg-pink-500 rounded-full mb-1"></div>
                    <span className="text-[10px] font-black uppercase tracking-widest">Hartă</span>
                </Link>
                <Link href="/create" className="text-gray-300 flex flex-col items-center gap-1 hover:text-pink-400">
                    <span className="text-[10px] font-black uppercase tracking-widest">Creează</span>
                </Link>
                <Link href="/chat" className="text-gray-300 flex flex-col items-center gap-1 hover:text-pink-400">
                    <span className="text-[10px] font-black uppercase tracking-widest">Chat</span>
                </Link>
            </nav>
        </main>
    )
}