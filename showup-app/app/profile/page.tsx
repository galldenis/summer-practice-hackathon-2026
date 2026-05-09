"use client"
import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { useRouter } from 'next/navigation'

const SPORTS_OPTIONS = ["Tenis", "Tenis de masă", "Fotbal", "Baschet", "Handbal", "Volei", "Badminton", "Alergat", "Padel"]

const SPORT_EMOJI: Record<string, string> = {
    "Tenis": "🎾", "Tenis de masă": "🏓", "Fotbal": "⚽", "Baschet": "🏀",
    "Handbal": "🤾", "Volei": "🏐", "Badminton": "🏸", "Alergat": "🏃", "Padel": "🎾"
}

const LEVELS = [
    { min: 1, max: 49, level: 1, label: 'Rookie', icon: '🥉', next: 50 },
    { min: 50, max: 99, level: 2, label: 'Jucător', icon: '🥈', next: 100 },
    { min: 100, max: 149, level: 3, label: 'Pro', icon: '🥇', next: 150 },
    { min: 150, max: Infinity, level: 4, label: 'Legend', icon: '👑', next: null },
]

const getLevel = (points: number) => LEVELS.find(l => points >= l.min && points <= l.max) || LEVELS[0]

const getProgress = (points: number) => {
    const lvl = getLevel(points)
    if (!lvl.next) return 100
    return Math.round(((points - lvl.min) / (lvl.next - lvl.min)) * 100)
}

interface Profile {
    id: string
    full_name: string
    gender: string
    sports_interests: string[]
    notification_start: string
    description: string
    avatar_url: string
    updated_at: string
}

interface SportPoint {
    sport_type: string
    points: number
}

export default function ProfilePage() {
    const router = useRouter()
    const [profile, setProfile] = useState<Profile | null>(null)
    const [email, setEmail] = useState('')
    const [loading, setLoading] = useState(true)
    const [saving, setSaving] = useState(false)
    const [editing, setEditing] = useState(false)
    const [sportPoints, setSportPoints] = useState<SportPoint[]>([])

    // Edit state
    const [fullName, setFullName] = useState('')
    const [description, setDescription] = useState('')
    const [selectedSports, setSelectedSports] = useState<string[]>([])
    const [notifTime, setNotifTime] = useState('08:00')
    const [gender, setGender] = useState('')

    useEffect(() => {
        const loadProfile = async () => {
            const { data: { user } } = await supabase.auth.getUser()
            if (!user) { router.push('/auth'); return }

            setEmail(user.email || '')

            const { data } = await supabase
                .from('profiles')
                .select('*')
                .eq('id', user.id)
                .single()

            if (data) {
                setProfile(data)
                setFullName(data.full_name || '')
                setDescription(data.description || '')
                setSelectedSports(data.sports_interests || [])
                setNotifTime(data.notification_start || '08:00')
                setGender(data.gender || '')
            }

            const { data: points } = await supabase
                .from('sport_points')
                .select('sport_type, points')
                .eq('user_id', user.id)
                .gt('points', 0)
                .order('points', { ascending: false })

            setSportPoints(points || [])
            setLoading(false)
        }
        loadProfile()
    }, [])

    const toggleSport = (sport: string) => {
        setSelectedSports(prev =>
            prev.includes(sport) ? prev.filter(s => s !== sport) : [...prev, sport]
        )
    }

    const handleSave = async () => {
        setSaving(true)
        const { data: { user } } = await supabase.auth.getUser()
        if (!user) return

        const { error } = await supabase.from('profiles').update({
            full_name: fullName,
            description,
            sports_interests: selectedSports,
            notification_start: notifTime,
            gender,
            updated_at: new Date().toISOString()
        }).eq('id', user.id)

        if (error) alert('Eroare: ' + error.message)
        else {
            setProfile(prev => prev ? { ...prev, full_name: fullName, description, sports_interests: selectedSports, notification_start: notifTime, gender } : prev)
            setEditing(false)
        }
        setSaving(false)
    }

    const handleLogout = async () => {
        await supabase.auth.signOut()
        router.push('/auth')
    }

    if (loading) return (
        <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-pink-500 to-orange-400">
            <div className="text-white font-black text-xl animate-pulse">Se încarcă...</div>
        </div>
    )

    const totalPoints = sportPoints.reduce((sum, s) => sum + s.points, 0)

    return (
        <main className="flex min-h-screen flex-col bg-slate-50 font-sans pb-24">
            <header className="bg-gradient-to-r from-pink-500 to-orange-500 pt-12 pb-24 px-6 relative">
                <button onClick={() => router.push('/')} className="text-white/80 text-xs font-black uppercase tracking-widest mb-4 block">
                    ← Înapoi
                </button>
                <h1 className="text-3xl font-black text-white italic uppercase tracking-tight">Profilul Meu</h1>
            </header>

            <div className="px-6 -mt-0 mb-6">
                <div className="bg-white rounded-3xl shadow-xl p-6 flex items-center gap-5">
                    <div className="w-20 h-20 rounded-full bg-gradient-to-br from-pink-500 to-orange-400 flex items-center justify-center shadow-lg flex-shrink-0">
                        <span className="text-white font-black text-3xl">
                            {(profile?.full_name || email).charAt(0).toUpperCase()}
                        </span>
                    </div>
                    <div className="flex-1 min-w-0">
                        <p className="font-black text-gray-900 text-lg uppercase italic truncate">
                            {profile?.full_name || 'Fără nume'}
                        </p>
                        <p className="text-gray-400 text-xs font-bold truncate">{email}</p>
                        <p className="text-gray-300 text-xs font-bold mt-1 uppercase">{profile?.gender}</p>
                        {totalPoints > 0 && (
                            <div className="mt-2 flex items-center gap-2">
                                <span className="text-sm">{getLevel(totalPoints).icon}</span>
                                <span className="text-xs font-black text-pink-500 uppercase">{getLevel(totalPoints).label}</span>
                                <span className="text-[10px] text-gray-400 font-bold">• {totalPoints} pts total</span>
                            </div>
                        )}
                    </div>
                    <button onClick={() => setEditing(!editing)}
                            className="bg-pink-50 text-pink-500 px-4 py-2 rounded-full font-black text-xs border-2 border-pink-200 hover:bg-pink-500 hover:text-white transition-all">
                        {editing ? 'Anulează' : 'Editează'}
                    </button>
                </div>
            </div>

            <div className="px-6 space-y-4">
                {editing ? (
                    <div className="bg-white rounded-3xl shadow-sm border border-gray-100 p-6 space-y-5">
                        <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Editează Profilul</p>

                        <input type="text" value={fullName} onChange={e => setFullName(e.target.value)}
                               placeholder="Nume Complet"
                               className="w-full p-4 bg-gray-50 rounded-2xl outline-none ring-1 ring-gray-100 focus:ring-2 focus:ring-pink-500 text-black font-bold" />

                        <div>
                            <p className="text-gray-400 text-[10px] font-black uppercase mb-3">Gen</p>
                            <div className="flex gap-2">
                                {['Masculin', 'Feminin', 'Altul'].map((g) => (
                                    <button key={g} type="button" onClick={() => setGender(g)}
                                            className={`flex-1 p-3 rounded-xl text-xs font-bold transition-all ${gender === g ? 'bg-pink-500 text-white' : 'bg-gray-50 text-gray-400'}`}>
                                        {g}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <textarea value={description} onChange={e => setDescription(e.target.value)}
                                  placeholder="Descriere (stil de joc, experiență...)"
                                  className="w-full p-4 bg-gray-50 rounded-2xl outline-none ring-1 ring-gray-100 focus:ring-2 focus:ring-pink-500 text-black h-24 resize-none" />

                        <div>
                            <p className="text-gray-400 text-[10px] font-black uppercase mb-3">Sporturi preferate</p>
                            <div className="flex flex-wrap gap-2">
                                {SPORTS_OPTIONS.map(sport => (
                                    <button key={sport} type="button" onClick={() => toggleSport(sport)}
                                            className={`px-4 py-2 rounded-full text-xs font-bold transition-all border ${selectedSports.includes(sport) ? 'bg-orange-500 border-orange-500 text-white' : 'bg-white border-gray-100 text-gray-400'}`}>
                                        {sport}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div>
                            <p className="text-gray-400 text-[10px] font-black uppercase mb-3">Notificări de la ora</p>
                            <input type="time" value={notifTime} onChange={e => setNotifTime(e.target.value)}
                                   className="w-full p-4 bg-gray-50 rounded-2xl outline-none text-black font-bold" />
                        </div>

                        <button onClick={handleSave} disabled={saving}
                                className="w-full py-4 bg-gradient-to-r from-pink-500 to-orange-500 text-white rounded-full font-black shadow-lg uppercase tracking-widest active:scale-95 transition-all">
                            {saving ? 'Se salvează...' : 'Salvează modificările'}
                        </button>
                    </div>
                ) : (
                    <>
                        <div className="bg-white rounded-3xl shadow-sm border border-gray-100 p-6">
                            <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-3">Despre mine</p>
                            <p className="text-gray-700 font-medium text-sm leading-relaxed">
                                {profile?.description || 'Nicio descriere adăugată încă.'}
                            </p>
                        </div>

                        <div className="bg-white rounded-3xl shadow-sm border border-gray-100 p-6">
                            <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-4">Sporturi preferate</p>
                            {profile?.sports_interests?.length ? (
                                <div className="flex flex-wrap gap-2">
                                    {profile.sports_interests.map(sport => (
                                        <span key={sport} className="px-4 py-2 bg-orange-50 text-orange-500 rounded-full text-xs font-black border border-orange-100">
                                            {SPORT_EMOJI[sport] || '🏅'} {sport}
                                        </span>
                                    ))}
                                </div>
                            ) : (
                                <p className="text-gray-300 text-sm font-bold">Niciun sport selectat.</p>
                            )}
                        </div>

                        {sportPoints.length > 0 && (
                            <div className="bg-white rounded-3xl shadow-sm border border-gray-100 p-6">
                                <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-4">Rankuri & Progres</p>
                                <div className="space-y-4">
                                    {sportPoints.map(sp => {
                                        const lvl = getLevel(sp.points)
                                        const progress = getProgress(sp.points)
                                        return (
                                            <div key={sp.sport_type}>
                                                <div className="flex items-center justify-between mb-1">
                                                    <div className="flex items-center gap-2">
                                                        <span className="text-base">{SPORT_EMOJI[sp.sport_type] || '🏅'}</span>
                                                        <span className="text-xs font-black text-gray-800 uppercase">{sp.sport_type}</span>
                                                        <span className="text-sm">{lvl.icon}</span>
                                                        <span className="text-[10px] font-black text-pink-500 uppercase">{lvl.label}</span>
                                                    </div>
                                                    <span className="text-[10px] font-black text-gray-400">
                                                        {lvl.next ? `${sp.points}/${lvl.next}` : `${sp.points} 👑`}
                                                    </span>
                                                </div>
                                                <div className="bg-gray-100 rounded-full h-2">
                                                    <div
                                                        className="bg-gradient-to-r from-pink-500 to-orange-500 h-2 rounded-full transition-all"
                                                        style={{ width: `${progress}%` }}
                                                    />
                                                </div>
                                                {lvl.next && (
                                                    <p className="text-[9px] text-gray-300 mt-1 font-bold">
                                                        {lvl.next - sp.points} meciuri până la {LEVELS[lvl.level]?.label} {LEVELS[lvl.level]?.icon}
                                                    </p>
                                                )}
                                            </div>
                                        )
                                    })}
                                </div>
                            </div>
                        )}

                        <div className="bg-white rounded-3xl shadow-sm border border-gray-100 p-6 flex items-center justify-between">
                            <div>
                                <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">Notificări de la ora</p>
                                <p className="text-gray-800 font-black text-2xl">{profile?.notification_start?.slice(0, 5) || '08:00'}</p>
                            </div>
                            <span className="text-4xl">🔔</span>
                        </div>
                    </>
                )}

                <button onClick={handleLogout}
                        className="w-full py-4 bg-gray-100 text-gray-400 rounded-full font-black text-xs uppercase tracking-widest hover:bg-red-50 hover:text-red-400 transition-all">
                    Deconectează-te
                </button>
            </div>
        </main>
    )
}