"use client"
import { useEffect, useState, useRef } from 'react'
import { supabase } from '../../../lib/supabase'
import { useRouter, useParams } from 'next/navigation'
import Link from 'next/link'

interface Message {
    id: string
    user_id: string
    content: string
    created_at: string
    sender_name?: string
}

interface EventInfo {
    id: string
    sport_type: string
    location_name: string
    creator_id: string
}

const SPORT_EMOJI: Record<string, string> = {
    "Tenis": "🎾", "Tenis de masă": "🏓", "Fotbal": "⚽", "Baschet": "🏀",
    "Handbal": "🤾", "Volei": "🏐", "Badminton": "🏸", "Alergat": "🏃", "Padel": "🎾"
}

export default function GroupChatPage() {
    const router = useRouter()
    const params = useParams()
    const eventId = params.eventId as string
    const bottomRef = useRef<HTMLDivElement>(null)
    const messagesRef = useRef<Message[]>([])

    const [user, setUser] = useState<any>(null)
    const [userProfile, setUserProfile] = useState<any>(null)
    const [eventInfo, setEventInfo] = useState<EventInfo | null>(null)
    const [messages, setMessages] = useState<Message[]>([])
    const [newMessage, setNewMessage] = useState('')
    const [loading, setLoading] = useState(true)
    const [sending, setSending] = useState(false)

    const loadMessages = async () => {
        const { data } = await supabase
            .from('chat_messages')
            .select('*')
            .eq('event_id', eventId)
            .order('created_at', { ascending: true })

        if (!data) return
        if (data.length === messagesRef.current.length) return

        const enriched = await Promise.all(data.map(async (msg) => {
            const { data: profile } = await supabase
                .from('profiles').select('full_name').eq('id', msg.user_id).single()
            return { ...msg, sender_name: profile?.full_name || 'User' }
        }))

        messagesRef.current = enriched
        setMessages(enriched)
    }

    useEffect(() => {
        const init = async () => {
            const { data: { user: currentUser } } = await supabase.auth.getUser()
            setUser(currentUser)

            if (currentUser) {
                const { data: profile } = await supabase
                    .from('profiles').select('full_name').eq('id', currentUser.id).single()
                setUserProfile(profile)
            }

            const { data: event } = await supabase
                .from('events')
                .select('id, sport_type, location_name, creator_id')
                .eq('id', eventId)
                .single()
            setEventInfo(event)

            await loadMessages()
            setLoading(false)
        }

        init()

        const interval = setInterval(() => { loadMessages() }, 2000)
        return () => clearInterval(interval)
    }, [eventId])

    useEffect(() => {
        bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
    }, [messages])

    const sendMessage = async () => {
        if (!newMessage.trim() || !user) return
        setSending(true)

        const content = newMessage.trim()
        setNewMessage('')

        const tempMsg: Message = {
            id: `temp-${Date.now()}`,
            user_id: user.id,
            content,
            created_at: new Date().toISOString(),
            sender_name: userProfile?.full_name || 'Tu'
        }
        setMessages(prev => [...prev, tempMsg])
        messagesRef.current = [...messagesRef.current, tempMsg]

        const { error } = await supabase.from('chat_messages').insert({
            event_id: eventId,
            user_id: user.id,
            content
        })

        if (error) {
            alert('Eroare: ' + error.message)
            setMessages(prev => prev.filter(m => m.id !== tempMsg.id))
        }

        setSending(false)
    }

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault()
            sendMessage()
        }
    }

    if (loading) return (
        <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-pink-500 to-orange-400">
            <div className="text-white font-black text-xl animate-pulse">Se încarcă...</div>
        </div>
    )

    return (
        <main className="flex flex-col h-screen bg-slate-50 font-sans">
            <header className="bg-gradient-to-r from-pink-500 to-orange-500 pt-10 pb-4 px-5 flex items-center gap-4 shadow-xl">
                <button onClick={() => router.push('/')}
                        className="w-9 h-9 bg-white/20 rounded-full flex items-center justify-center text-white font-black hover:bg-white/30 transition-all flex-shrink-0">
                    ←
                </button>
                <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                        <span className="text-2xl">{SPORT_EMOJI[eventInfo?.sport_type || ''] || '🏅'}</span>
                        <p className="font-black text-white uppercase italic text-lg truncate">{eventInfo?.sport_type}</p>
                    </div>
                    <p className="text-white/70 text-xs font-bold truncate">📍 {eventInfo?.location_name}</p>
                </div>
                <div className="w-2 h-2 bg-green-400 rounded-full flex-shrink-0 shadow-lg"></div>
            </header>

            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
                {messages.length === 0 && (
                    <div className="text-center py-16">
                        <p className="text-4xl mb-3">💬</p>
                        <p className="text-gray-400 font-black text-xs uppercase tracking-widest">Niciun mesaj încă</p>
                        <p className="text-gray-300 text-xs mt-1">Fii primul care scrie!</p>
                    </div>
                )}

                {messages.map((msg, i) => {
                    const isMe = msg.user_id === user?.id
                    const prevMsg = messages[i - 1]
                    const showName = !isMe && prevMsg?.user_id !== msg.user_id

                    return (
                        <div key={msg.id} className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}>
                            <div className={`max-w-[75%] ${isMe ? '' : 'flex gap-2 items-end'}`}>
                                {!isMe && (
                                    <Link href={`/profile/${msg.user_id}`}>
                                        <div className="w-7 h-7 rounded-full bg-gradient-to-br from-pink-400 to-orange-400 flex items-center justify-center flex-shrink-0 mb-1">
                                            <span className="text-white font-black text-xs">{msg.sender_name?.charAt(0).toUpperCase()}</span>
                                        </div>
                                    </Link>
                                )}
                                <div>
                                    {showName && (
                                        <p className="text-[10px] font-black text-gray-400 uppercase mb-1 ml-1">{msg.sender_name}</p>
                                    )}
                                    <div className={`px-4 py-3 rounded-3xl text-sm font-medium shadow-sm ${
                                        isMe
                                            ? 'bg-gradient-to-r from-pink-500 to-orange-500 text-white rounded-br-sm'
                                            : 'bg-white text-gray-800 rounded-bl-sm border border-gray-100'
                                    }`}>
                                        {msg.content}
                                    </div>
                                    <p className={`text-[9px] text-gray-300 mt-1 font-bold ${isMe ? 'text-right' : 'text-left ml-1'}`}>
                                        {new Date(msg.created_at).toLocaleTimeString('ro-RO', { hour: '2-digit', minute: '2-digit' })}
                                    </p>
                                </div>
                            </div>
                        </div>
                    )
                })}
                <div ref={bottomRef} />
            </div>

            <div className="bg-white border-t border-gray-100 px-4 py-3 shadow-2xl">
                {!user ? (
                    <div className="text-center py-2">
                        <p className="text-gray-400 font-black text-xs uppercase tracking-widest">Loghează-te pentru a scrie</p>
                    </div>
                ) : (
                    <div className="flex gap-3 items-end">
                        <textarea
                            value={newMessage}
                            onChange={e => setNewMessage(e.target.value)}
                            onKeyDown={handleKeyDown}
                            placeholder="Scrie un mesaj..."
                            rows={1}
                            className="flex-1 p-3 bg-gray-50 rounded-2xl outline-none ring-1 ring-gray-100 focus:ring-2 focus:ring-pink-500 text-black font-medium resize-none text-sm"
                        />
                        <button
                            onClick={sendMessage}
                            disabled={sending || !newMessage.trim()}
                            className="w-11 h-11 bg-gradient-to-r from-pink-500 to-orange-500 rounded-full flex items-center justify-center shadow-lg active:scale-95 transition-all disabled:opacity-40 flex-shrink-0">
                            <span className="text-white text-lg">↑</span>
                        </button>
                    </div>
                )}
            </div>
        </main>
    )
}