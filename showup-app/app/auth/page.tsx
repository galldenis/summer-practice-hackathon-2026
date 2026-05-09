"use client"
import React, { useState } from 'react'
import { supabase } from "../../lib/supabase"
import { useRouter } from 'next/navigation'

const SPORTS_OPTIONS = ["Tenis", "Tenis de masă", "Fotbal", "Baschet", "Handbal", "Volei", "Badminton", "Alergat", "Padel"];

export default function AuthPage() {
    const [isLogin, setIsLogin] = useState(true)
    const [loading, setLoading] = useState(false)
    const router = useRouter()

    // Form State
    const [email, setEmail] = useState('')
    const [password, setPassword] = useState('')
    const [fullName, setFullName] = useState('')
    const [gender, setGender] = useState('prefer-not-to-say')
    const [selectedSports, setSelectedSports] = useState<string[]>([])
    const [notifTime, setNotifTime] = useState('08:00')
    const [description, setDescription] = useState('')

    const toggleSport = (sport: string) => {
        setSelectedSports(prev =>
            prev.includes(sport) ? prev.filter(s => s !== sport) : [...prev, sport]
        )
    }

    const handleAuth = async (e: React.FormEvent) => {
        e.preventDefault()
        setLoading(true)

        if (isLogin) {
            const { error } = await supabase.auth.signInWithPassword({ email, password })
            if (error) alert(error.message)
            else router.push('/')
        } else {
            // 1. Sign Up în Auth
            const { data: authData, error: authError } = await supabase.auth.signUp({ email, password })

            if (authError) {
                alert(authError.message)
            } else if (authData.user) {
                // 2. Inserăm restul datelor în tabelul Profiles
                const { error: profileError } = await supabase.from('profiles').insert([
                    {
                        id: authData.user.id,
                        full_name: fullName,
                        gender: gender,
                        sports_interests: selectedSports,
                        notification_start: notifTime,
                        description: description
                    }
                ])

                if (profileError) alert("Eroare profil: " + profileError.message)
                else {
                    alert('Cont creat cu succes!');
                    router.push('/');
                }
            }
        }
        setLoading(false)
    }

    return (
        <main className="flex min-h-screen items-center justify-center bg-gradient-to-br from-pink-500 via-red-500 to-orange-400 p-4 py-10">
            <div className="w-full max-w-xl bg-white rounded-[32px] p-8 shadow-2xl overflow-y-auto max-h-[90vh]">
                <div className="text-center mb-6">
                    <h1 className="text-4xl font-black italic text-transparent bg-clip-text bg-gradient-to-r from-pink-500 to-orange-500">ShowUp</h1>
                    <p className="text-gray-400 font-bold uppercase text-xs tracking-widest mt-2">
                        {isLogin ? 'Welcome back' : 'Create your pro profile'}
                    </p>
                </div>

                <form onSubmit={handleAuth} className="space-y-6">
                    {/* Email & Password (Always needed) */}
                    <div className="grid grid-cols-1 gap-4">
                        <input type="email" placeholder="Email" className="p-4 bg-gray-50 rounded-2xl outline-none ring-1 ring-gray-100 focus:ring-2 ring-pink-500 text-black" onChange={(e) => setEmail(e.target.value)} required />
                        <input type="password" placeholder="Parolă" className="p-4 bg-gray-50 rounded-2xl outline-none ring-1 ring-gray-100 focus:ring-2 ring-pink-500 text-black" onChange={(e) => setPassword(e.target.value)} required />
                    </div>

                    {!isLogin && (
                        <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
                            {/* Nume Complet */}
                            <input type="text" placeholder="Nume Complet" className="w-full p-4 bg-gray-50 rounded-2xl outline-none ring-1 ring-gray-100 focus:ring-2 ring-pink-500 text-black" onChange={(e) => setFullName(e.target.value)} required />

                            {/* Gen */}
                            <div>
                                <p className="text-gray-400 text-[10px] font-black uppercase mb-3 px-2">Gen</p>
                                <div className="flex gap-2">
                                    {['Masculin', 'Feminin', 'Altul'].map((g) => (
                                        <button key={g} type="button" onClick={() => setGender(g)}
                                                className={`flex-1 p-3 rounded-xl text-xs font-bold transition-all ${gender === g ? 'bg-pink-500 text-white' : 'bg-gray-50 text-gray-400'}`}>
                                            {g}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {/* Sporturi Preferate */}
                            <div>
                                <p className="text-gray-400 text-[10px] font-black uppercase mb-3 px-2">Sporturi preferate (alege mai multe)</p>
                                <div className="flex flex-wrap gap-2">
                                    {SPORTS_OPTIONS.map((sport) => (
                                        <button key={sport} type="button" onClick={() => toggleSport(sport)}
                                                className={`px-4 py-2 rounded-full text-xs font-bold transition-all border ${selectedSports.includes(sport) ? 'bg-orange-500 border-orange-500 text-white shadow-md' : 'bg-white border-gray-100 text-gray-400 hover:border-orange-200'}`}>
                                            {sport}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {/* Timp Notificari */}
                            <div>
                                <p className="text-gray-400 text-[10px] font-black uppercase mb-3 px-2">Vrei notificări începând cu ora:</p>
                                <input type="time" value={notifTime} onChange={(e) => setNotifTime(e.target.value)}
                                       className="w-full p-4 bg-gray-50 rounded-2xl outline-none border-none text-black font-bold" />
                            </div>

                            {/* Descriere */}
                            <textarea placeholder="Spune-ne ceva despre tine (stil de joc, experiență...)"
                                      className="w-full p-4 bg-gray-50 rounded-2xl outline-none ring-1 ring-gray-100 focus:ring-2 ring-pink-500 text-black h-24 resize-none"
                                      onChange={(e) => setDescription(e.target.value)} />
                        </div>
                    )}

                    <button type="submit" disabled={loading}
                            className="w-full py-5 bg-gradient-to-r from-pink-500 via-red-500 to-orange-500 text-white rounded-full font-black shadow-xl transform active:scale-95 transition-all uppercase tracking-widest">
                        {loading ? 'Processing...' : (isLogin ? 'Log In' : 'Create Account')}
                    </button>
                </form>

                <button onClick={() => setIsLogin(!isLogin)} className="w-full mt-6 text-[10px] text-gray-400 font-black uppercase tracking-widest hover:text-pink-500 transition-colors">
                    {isLogin ? 'Nu ai cont? Înregistrează-te' : 'Ai deja cont? Loghează-te'}
                </button>
            </div>
        </main>
    )
}