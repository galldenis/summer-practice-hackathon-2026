"use client"
import { useState, useEffect } from 'react'
import { supabase } from '../../lib/supabase'
import { useRouter } from 'next/navigation'
import dynamic from 'next/dynamic'

const SPORTS_OPTIONS = ["Tenis", "Tenis de masă", "Fotbal", "Baschet", "Handbal", "Volei", "Badminton", "Alergat", "Padel"]
const SPORT_EMOJI: Record<string, string> = {
    "Tenis": "🎾", "Tenis de masă": "🏓", "Fotbal": "⚽", "Baschet": "🏀",
    "Handbal": "🤾", "Volei": "🏐", "Badminton": "🏸", "Alergat": "🏃", "Padel": "🎾"
}

const CreateMapDynamic = dynamic(() => import('../components/CreateMap'), { ssr: false })

export default function CreateEventPage() {
    const router = useRouter()
    const [loading, setLoading] = useState(false)
    const [sport, setSport] = useState('')
    const [locationName, setLocationName] = useState('')
    const [lat, setLat] = useState<number | null>(null)
    const [lng, setLng] = useState<number | null>(null)
    const [date, setDate] = useState('')
    const [time, setTime] = useState('')
    const [maxParticipants, setMaxParticipants] = useState(10)
    const [price, setPrice] = useState(0)
    const [description, setDescription] = useState('')

    useEffect(() => {
        supabase.auth.getUser().then(({ data }) => {
            if (!data.user) router.push('/auth')
        })
    }, [])

    const sendNotifications = async (eventId: string, creatorName: string, sportType: string, startTime: string, locName: string) => {
        const { data: profiles } = await supabase
            .from('profiles')
            .select('id, sports_interests')

        if (!profiles) return

        const { data: { user } } = await supabase.auth.getUser()
        const hora = new Date(startTime).toLocaleTimeString('ro-RO', { hour: '2-digit', minute: '2-digit' })
        const ziua = new Date(startTime).toLocaleDateString('ro-RO', { day: '2-digit', month: '2-digit' })

        const notifications = profiles
            .filter(p => {
                if (p.id === user?.id) return false
                if (!p.sports_interests) return false
                const sports = Array.isArray(p.sports_interests) ? p.sports_interests : []
                return sports.includes(sportType)
            })
            .map(p => ({
                user_id: p.id,
                event_id: eventId,
                message: `${creatorName} organizează ${SPORT_EMOJI[sportType] || ''} ${sportType} pe ${ziua} la ${hora} — ${locName}. Te bagi?`
            }))

        if (notifications.length > 0) {
            await supabase.from('notifications').insert(notifications)
        }
    }

    const handleSubmit = async () => {
        if (!sport) { alert('Alege un sport!'); return }
        if (!locationName) { alert('Adaugă numele locației!'); return }
        if (!lat || !lng) { alert('Apasă pe hartă să alegi locația!'); return }
        if (!date || !time) { alert('Alege data și ora!'); return }

        setLoading(true)
        const { data: { user } } = await supabase.auth.getUser()
        if (!user) { router.push('/auth'); return }

        const { data: creatorProfile } = await supabase
            .from('profiles').select('full_name').eq('id', user.id).single()

        const start_time = new Date(`${date}T${time}`).toISOString()

        const { data: newEvent, error } = await supabase.from('events').insert({
            creator_id: user.id,
            sport_type: sport,
            location_name: locationName,
            lat,
            lng,
            start_time,
            max_participants: maxParticipants,
            price_per_person: price,
            description
        }).select().single()

        if (error) {
            alert('Eroare: ' + error.message)
            setLoading(false)
            return
        }

        await sendNotifications(
            newEvent.id,
            creatorProfile?.full_name || 'Cineva',
            sport,
            start_time,
            locationName
        )

        router.push('/')
        setLoading(false)
    }

    return (
        <main className="flex min-h-screen flex-col bg-slate-50 font-sans pb-24">
            <header className="bg-gradient-to-r from-pink-500 to-orange-500 pt-12 pb-6 px-6">
                <button onClick={() => router.push('/')} className="text-white/80 text-xs font-black uppercase tracking-widest mb-4 block">
                    ← Înapoi
                </button>
                <h1 className="text-3xl font-black text-white italic uppercase tracking-tight">Creează Event</h1>
            </header>

            <div className="px-5 py-6 space-y-5">
                <div className="bg-white rounded-3xl p-5 shadow-sm border border-gray-100">
                    <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-3">Sport</p>
                    <div className="flex flex-wrap gap-2">
                        {SPORTS_OPTIONS.map(s => (
                            <button key={s} onClick={() => setSport(s)}
                                    className={`px-4 py-2 rounded-full text-xs font-bold transition-all border ${sport === s ? 'bg-orange-500 border-orange-500 text-white shadow-md' : 'bg-white border-gray-100 text-gray-400 hover:border-orange-200'}`}>
                                {SPORT_EMOJI[s]} {s}
                            </button>
                        ))}
                    </div>
                </div>

                <div className="bg-white rounded-3xl p-5 shadow-sm border border-gray-100">
                    <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-3">Locație</p>
                    <input
                        type="text"
                        placeholder="Numele locației (ex: Baza Olimpia)"
                        value={locationName}
                        onChange={e => setLocationName(e.target.value)}
                        className="w-full p-4 bg-gray-50 rounded-2xl outline-none ring-1 ring-gray-100 focus:ring-2 focus:ring-pink-500 text-black font-bold mb-3"
                    />
                    <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2">
                        {lat && lng ? `✅ ${lat.toFixed(4)}, ${lng.toFixed(4)}` : '👇 Apasă pe hartă să marchezi locul'}
                    </p>
                    <CreateMapDynamic lat={lat} lng={lng} onPick={(la, ln) => { setLat(la); setLng(ln) }} />
                </div>

                <div className="bg-white rounded-3xl p-5 shadow-sm border border-gray-100">
                    <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-3">Data și ora</p>
                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <p className="text-[10px] text-gray-400 font-bold mb-1">Data</p>
                            <input type="date" value={date} onChange={e => setDate(e.target.value)}
                                   className="w-full p-3 bg-gray-50 rounded-2xl outline-none ring-1 ring-gray-100 focus:ring-2 focus:ring-pink-500 text-black font-bold" />
                        </div>
                        <div>
                            <p className="text-[10px] text-gray-400 font-bold mb-1">Ora</p>
                            <input type="time" value={time} onChange={e => setTime(e.target.value)}
                                   className="w-full p-3 bg-gray-50 rounded-2xl outline-none ring-1 ring-gray-100 focus:ring-2 focus:ring-pink-500 text-black font-bold" />
                        </div>
                    </div>
                </div>

                <div className="bg-white rounded-3xl p-5 shadow-sm border border-gray-100">
                    <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-3">Detalii</p>
                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <p className="text-[10px] text-gray-400 font-bold mb-1">Max participanți</p>
                            <div className="flex items-center gap-2">
                                <button onClick={() => setMaxParticipants(p => Math.max(2, p - 1))}
                                        className="w-10 h-10 bg-gray-100 rounded-full font-black text-gray-500 text-lg">−</button>
                                <span className="flex-1 text-center font-black text-gray-800 text-xl">{maxParticipants}</span>
                                <button onClick={() => setMaxParticipants(p => Math.min(50, p + 1))}
                                        className="w-10 h-10 bg-pink-500 rounded-full font-black text-white text-lg">+</button>
                            </div>
                        </div>
                        <div>
                            <p className="text-[10px] text-gray-400 font-bold mb-1">Preț / persoană (RON)</p>
                            <div className="flex items-center gap-2">
                                <button onClick={() => setPrice(p => Math.max(0, p - 5))}
                                        className="w-10 h-10 bg-gray-100 rounded-full font-black text-gray-500 text-lg">−</button>
                                <span className="flex-1 text-center font-black text-gray-800 text-xl">{price}</span>
                                <button onClick={() => setPrice(p => p + 5)}
                                        className="w-10 h-10 bg-pink-500 rounded-full font-black text-white text-lg">+</button>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="bg-white rounded-3xl p-5 shadow-sm border border-gray-100">
                    <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-3">Descriere (opțional)</p>
                    <textarea
                        placeholder="Ex: Meci casual, toți sunt bineveniți, aduceți apă..."
                        value={description}
                        onChange={e => setDescription(e.target.value)}
                        className="w-full p-4 bg-gray-50 rounded-2xl outline-none ring-1 ring-gray-100 focus:ring-2 focus:ring-pink-500 text-black h-24 resize-none"
                    />
                </div>

                <button onClick={handleSubmit} disabled={loading}
                        className="w-full py-5 bg-gradient-to-r from-pink-500 via-red-500 to-orange-500 text-white rounded-full font-black shadow-xl uppercase tracking-widest active:scale-95 transition-all text-sm">
                    {loading ? 'Se creează...' : '🚀 Creează Evenimentul'}
                </button>
            </div>
        </main>
    )
}