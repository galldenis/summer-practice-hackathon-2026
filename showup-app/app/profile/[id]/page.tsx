"use client"
import { useEffect, useState } from 'react'
import { supabase } from '../../../lib/supabase'
import { useRouter, useParams } from 'next/navigation'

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

const getLevel = (points: number) => {
    return LEVELS.find(l => points >= l.min && points <= l.max) || LEVELS[0]
}

const getProgress = (points: number) => {
    const lvl = getLevel(points)
    if (!lvl.next) return 100
    const prevMin = lvl.min
    return Math.round(((points - prevMin) / (lvl.next - prevMin)) * 100)
}

interface Profile {
    id: string
    full_name: string
    gender: string
    sports_interests: string[]
    description: string
}

interface SportPoint {
    sport_type: string
    points: number
}

export default function PublicProfilePage() {
    const router = useRouter()
    const params = useParams()
    const [profile, setProfile] = useState<Profile | null>(null)
    const [sportPoints, setSportPoints] = useState<SportPoint[]>([])
    const [loading, setLoading] = useState(true)
    const [notFound, setNotFound] = useState(false)

    useEffect(() => {
        const load = async () => {
            const { data, error } = await supabase
                .from('profiles')
                .select('id, full_name, gender, sports_interests, description')
                .eq('id', params.id)
                .single()

            if (error || !data) { setNotFound(true); setLoading(false); return }
            setProfile(data)

            const { data: points } = await supabase
                .from('sport_points')
                .select('sport_type, points')
                .eq('user_id', params.id)
                .gt('points', 0)
                .order('points', { ascending: false })

            setSportPoints(points || [])
            setLoading(false)
        }
        load()
    }, [params.id])

    if (loading) return (
        <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-pink-500 to-orange-400">
            <div className="text-white font-black text-xl animate-pulse">Se încarcă...</div>
        </div>
    )

    if (notFound) return (
        <div className="flex min-h-screen items-center justify-center bg-slate-50">
            <div className="text-center">
                <p className="text-6xl mb-4">🤷</p>
                <p className="font-black text-gray-400 uppercase">Profil negăsit</p>
                <button onClick={() => router.push('/')} className="mt-6 px-6 py-3 bg-pink-500 text-white rounded-full font-black text-xs uppercase">
                    Acasă
                </button>
            </div>
        </div>
    )

    const totalPoints = sportPoints.reduce((sum, s) => sum + s.points, 0)

    return (
        <main className="flex min-h-screen flex-col bg-slate-50 font-sans pb-24">
            <header className="bg-gradient-to-r from-pink-500 to-orange-500 pt-12 pb-24 px-6">
                <button onClick={() => router.back()} className="text-white/80 text-xs font-black uppercase tracking-widest mb-4 block">
                    ← Înapoi
                </button>
                <h1 className="text-3xl font-black text-white italic uppercase tracking-tight">Profil Jucător</h1>
            </header>

            <div className="px-6 -mt-16 mb-6">
                <div className="bg-white rounded-3xl shadow-xl p-6 flex items-center gap-5">
                    <div className="w-20 h-20 rounded-full bg-gradient-to-br from-pink-500 to-orange-400 flex items-center justify-center shadow-lg flex-shrink-0">
                        <span className="text-white font-black text-3xl">
                            {profile?.full_name?.charAt(0).toUpperCase()}
                        </span>
                    </div>
                    <div className="flex-1">
                        <p className="font-black text-gray-900 text-lg uppercase italic">
                            {profile?.full_name}
                        </p>
                        <p className="text-gray-300 text-xs font-bold uppercase mt-1">{profile?.gender}</p>
                        {totalPoints > 0 && (
                            <div className="mt-2 flex items-center gap-2">
                                <span className="text-sm">{getLevel(totalPoints).icon}</span>
                                <span className="text-xs font-black text-pink-500 uppercase">{getLevel(totalPoints).label}</span>
                                <span className="text-[10px] text-gray-400 font-bold">• {totalPoints} pts total</span>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            <div className="px-6 space-y-4">
                <div className="bg-white rounded-3xl shadow-sm border border-gray-100 p-6">
                    <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-3">Despre</p>
                    <p className="text-gray-700 font-medium text-sm leading-relaxed">
                        {profile?.description || 'Nicio descriere.'}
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
            </div>
        </main>
    )
}