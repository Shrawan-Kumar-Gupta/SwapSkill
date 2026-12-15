import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'
import { Link, useNavigate, useOutletContext, useParams } from 'react-router-dom'
import { useUser } from '@clerk/react'
import { useSupabase } from '../../hooks/useSupabase'
import type { LayoutContext } from '../../hooks/useBadges'
import { loadFriends } from '../../lib/requests'
import type { Friend } from '../../lib/requests'
import { useCall } from '../../context/callContext'
import {
  loadConversation,
  loadRecentMessages,
  markConversationRead,
  sendMessage,
  toMessage,
} from '../../lib/messages'
import type { Message, MessageRow } from '../../lib/messages'

function Avatar({ name, src, size = 'h-12 w-12' }: { name: string; src: string; size?: string }) {
  if (src) {
    return <img src={src} alt={name} className={`${size} shrink-0 rounded-full object-cover`} />
  }
  return (
    <div className={`${size} flex shrink-0 items-center justify-center rounded-full bg-violet-100 font-bold text-indigo-700`}>
      {name.charAt(0).toUpperCase()}
    </div>
  )
}

const timeOf = (iso: string) =>
  new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })

const dayOf = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })

function listTime(iso: string) {
  const d = new Date(iso)
  return d.toDateString() === new Date().toDateString()
    ? timeOf(iso)
    : d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

function Chat() {
  const { user } = useUser()
  const supabase = useSupabase()
  const { refreshBadges } = useOutletContext<LayoutContext>()
  const { userId: activeId } = useParams()
  const navigate = useNavigate()
  const { status: callStatus, startCall } = useCall()
  const myId = user?.id

  const [friends, setFriends] = useState<Friend[] | null>(null)
  const [recent, setRecent] = useState<Message[]>([])
  const [listError, setListError] = useState('')
  

  const [messages, setMessages] = useState<Message[]>([])
  const [threadLoading, setThreadLoading] = useState(false)

  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)
  const [sendError, setSendError] = useState('')

  const scrollRef = useRef<HTMLDivElement>(null)

  /* ---------- Conversation list ---------- */
  const loadList = useCallback(async () => {
    if (!supabase || !myId) return
    try {
      const [f, r] = await Promise.all([loadFriends(supabase, myId), loadRecentMessages(supabase)])
      setFriends(f)
      setRecent(r)
      setListError('')
    } catch (err) {
      console.error(err)
      setListError('Could not load your chats.')
    }
  }, [supabase, myId])

  useEffect(() => {
    loadList()
    const timer = setInterval(loadList, 10000)
    return () => clearInterval(timer)
  }, [loadList])

  /* ---------- Open conversation ---------- */
  const syncThread = useCallback(
    async (silent: boolean) => {
      if (!supabase || !myId || !activeId) return
      try {
        const list = await loadConversation(supabase, myId, activeId)
        setMessages(list)
        if (list.some((m) => m.senderId === activeId && !m.readAt)) {
          await markConversationRead(supabase, myId, activeId)
          refreshBadges()
          loadList()
        }
      } catch (err) {
        console.error(err)
      } finally {
        if (!silent) setThreadLoading(false)
      }
    },
    [supabase, myId, activeId, refreshBadges, loadList],
  )

  useEffect(() => {
    setMessages([])
    setSendError('')
    setDraft('')
    if (!activeId) return
    setThreadLoading(true)
    syncThread(false)
    const timer = setInterval(() => syncThread(true), 8000)
    return () => clearInterval(timer)
  }, [activeId, syncThread])

  /* ---------- Live incoming messages ---------- */
  useEffect(() => {
    if (!supabase || !myId) return

    const channel = supabase
      .channel(`chat-${myId}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'messages', filter: `recipient_id=eq.${myId}` },
        (payload) => {
          const m = toMessage(payload.new as MessageRow)
          if (m.senderId === activeId) syncThread(true)
          loadList()
          refreshBadges()
        },
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [supabase, myId, activeId, syncThread, loadList, refreshBadges])

  /* ---------- Keep the view at the newest message ---------- */
  useEffect(() => {
    const el = scrollRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [messages.length, activeId, threadLoading])

  /* ---------- Derived data ---------- */
  const previews = useMemo(() => {
    const map = new Map<string, { last?: Message; unread: number }>()
    for (const m of recent) {
      const other = m.senderId === myId ? m.recipientId : m.senderId
      const entry = map.get(other) ?? { unread: 0 }
      if (!entry.last) entry.last = m
      if (m.recipientId === myId && !m.readAt) entry.unread++
      map.set(other, entry)
    }
    return map
  }, [recent, myId])

  const sortedFriends = useMemo(
    () =>
      [...(friends ?? [])].sort((a, b) => {
        const ta = previews.get(a.userId)?.last?.createdAt ?? ''
        const tb = previews.get(b.userId)?.last?.createdAt ?? ''
        if (ta !== tb) return tb.localeCompare(ta)
        return a.fullName.localeCompare(b.fullName)
      }),
    [friends, previews],
  )

  const active = friends?.find((f) => f.userId === activeId)
  const activeName = active ? active.fullName || 'SkillSwap member' : ''
  const lastMineId = [...messages].reverse().find((m) => m.senderId === myId)?.id

  /* ---------- Sending ---------- */
  const send = async () => {
    const body = draft.trim()
    if (!body || !supabase || !activeId || sending) return
    setSending(true)
    setSendError('')
    try {
      const m = await sendMessage(supabase, activeId, body)
      setMessages((prev) => (prev.some((x) => x.id === m.id) ? prev : [...prev, m]))
      setRecent((prev) => [m, ...prev])
      setDraft('')
    } catch (err) {
      console.error(err)
      setSendError(err instanceof Error ? err.message : 'Could not send your message.')
    } finally {
      setSending(false)
    }
  }

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      send()
    }
  }

  return (
    <div className="mx-auto h-[calc(100dvh-4rem)] max-w-6xl md:p-4">
      <div className="grid h-full overflow-hidden bg-white md:grid-cols-[340px_1fr] md:rounded-3xl md:border md:border-slate-200 md:shadow-xl md:shadow-indigo-100/60">
        {/* ---------- Conversation list ---------- */}
        <aside className={`${activeId ? 'hidden md:flex' : 'flex'} min-h-0 flex-col border-r border-slate-100`}>
          <div className="border-b border-slate-100 px-5 py-4">
            <h1 className="text-2xl font-extrabold tracking-tight text-[#14104a]">Chats</h1>
            <p className="text-sm text-slate-500">Message people you swap skills with.</p>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto">
            {listError ? (
              <p className="p-5 text-red-600">{listError}</p>
            ) : friends === null ? (
              <div className="flex justify-center p-8">
                <div className="h-8 w-8 animate-spin rounded-full border-4 border-indigo-200 border-t-indigo-600" />
              </div>
            ) : sortedFriends.length === 0 ? (
              <div className="p-6 text-center">
                <p className="text-4xl">💬</p>
                <p className="mt-3 font-semibold text-[#14104a]">No chats yet</p>
                <p className="mt-1 text-sm text-slate-500">
                  When a swap request is accepted, you can chat with that person here.
                </p>
                <Link
                  to="/discover"
                  className="mt-4 inline-block rounded-xl bg-indigo-600 px-5 py-2.5 font-semibold text-white hover:bg-indigo-700"
                >
                  Find people
                </Link>
              </div>
            ) : (
              <ul>
                {sortedFriends.map((f) => {
                  const name = f.fullName || 'SkillSwap member'
                  const info = previews.get(f.userId)
                  const last = info?.last
                  const unread = info?.unread ?? 0
                  return (
                    <li key={f.userId}>
                      <Link
                        to={`/chat/${f.userId}`}
                        className={`flex items-center gap-3 px-5 py-4 transition hover:bg-violet-50 ${
                          f.userId === activeId ? 'bg-violet-100/70' : ''
                        }`}
                      >
                        <Avatar name={name} src={f.imageUrl} />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <p className="truncate font-bold text-[#14104a]">{name}</p>
                            {last && <span className="shrink-0 text-xs text-slate-400">{listTime(last.createdAt)}</span>}
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <p className={`truncate text-sm ${unread ? 'font-semibold text-slate-700' : 'text-slate-500'}`}>
                              {last
                                ? `${last.senderId === myId ? 'You: ' : ''}${last.body}`
                                : f.username
                                  ? `@${f.username}`
                                  : 'Say hello 👋'}
                            </p>
                            {unread > 0 && (
                              <span className="shrink-0 rounded-full bg-indigo-600 px-2 py-0.5 text-xs font-bold text-white">
                                {unread}
                              </span>
                            )}
                          </div>
                        </div>
                      </Link>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        </aside>

        {/* ---------- Conversation ---------- */}
        <section className={`${activeId ? 'flex' : 'hidden md:flex'} min-h-0 flex-col bg-slate-50/60`}>
          {!activeId ? (
            <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
              <p className="text-6xl">💬</p>
              <h2 className="mt-4 text-2xl font-bold text-[#14104a]">Select a chat</h2>
              <p className="mt-2 text-slate-500">Choose a friend on the left to start talking.</p>
            </div>
          ) : friends === null ? (
            <div className="flex flex-1 items-center justify-center">
              <div className="h-8 w-8 animate-spin rounded-full border-4 border-indigo-200 border-t-indigo-600" />
            </div>
          ) : !active ? (
            <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
              <p className="text-5xl">🔒</p>
              <h2 className="mt-4 text-xl font-bold text-[#14104a]">You can only chat with friends</h2>
              <p className="mt-2 text-slate-500">Send a swap request. Once it is accepted, you can message each other.</p>
              <Link to="/discover" className="mt-4 font-semibold text-indigo-600 hover:underline">
                Go to Discover →
              </Link>
            </div>
          ) : (
            <>
              {/* Header */}
              <div className="flex items-center gap-3 border-b border-slate-100 bg-white px-4 py-3 md:px-5">
                <button
                  onClick={() => navigate('/chat')}
                  aria-label="Back to chats"
                  className="rounded-lg p-2 text-[#14104a] hover:bg-violet-100 md:hidden"
                >
                  <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M15 6l-6 6 6 6" />
                  </svg>
                </button>
                <Link
  to={`/people/${active.userId}`}
  title="View profile"
  className="flex min-w-0 flex-1 items-center gap-3 rounded-xl transition hover:opacity-80"
>
            <Avatar name={activeName} src={active.imageUrl} size="h-11 w-11" />
  <div className="min-w-0 flex-1">
    <p className="truncate font-bold text-[#14104a]">{activeName}</p>
    <p className="truncate text-sm text-slate-500">
      {active.username ? `@${active.username} · ` : ''}
      {active.theyTeach} ⇄ {active.youTeach}
    </p>
  </div>
</Link>
                <button
    onClick={() =>
    startCall({
      userId: active.userId,
      name: activeName,
      imageUrl: active.imageUrl,
      username: active.username || undefined,
    })
  }
  disabled={callStatus !== 'idle' && callStatus !== 'ended'}
  title="Start a voice call"
  className="rounded-xl border-2 border-indigo-200 px-4 py-2 text-sm font-semibold text-indigo-700 transition hover:border-indigo-400 hover:bg-violet-50 disabled:cursor-not-allowed disabled:opacity-50"
>
  📞 Call
</button>
              </div>

              {/* Messages */}
              <div ref={scrollRef} className="min-h-0 flex-1 space-y-1 overflow-y-auto px-4 py-5 md:px-6">
                {threadLoading ? (
                  <div className="flex justify-center pt-10">
                    <div className="h-8 w-8 animate-spin rounded-full border-4 border-indigo-200 border-t-indigo-600" />
                  </div>
                ) : messages.length === 0 ? (
                  <div className="pt-16 text-center">
                    <p className="text-5xl">👋</p>
                    <p className="mt-3 font-semibold text-[#14104a]">Say hello to {activeName}</p>
                    <p className="text-sm text-slate-500">Plan your first skill swap session.</p>
                  </div>
                ) : (
                  messages.map((m, i) => {
                    const mine = m.senderId === myId
                    const showDay = i === 0 || dayOf(messages[i - 1].createdAt) !== dayOf(m.createdAt)
                    return (
                      <div key={m.id}>
                        {showDay && (
                          <p className="my-4 text-center text-xs font-semibold uppercase tracking-wide text-slate-400">
                            {dayOf(m.createdAt)}
                          </p>
                        )}
                        <div className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                          <div
                            className={`max-w-[80%] rounded-2xl px-4 py-2.5 shadow-sm ${
                              mine
                                ? 'rounded-br-md bg-indigo-600 text-white'
                                : 'rounded-bl-md border border-slate-200 bg-white text-slate-800'
                            }`}
                          >
                            <p className="whitespace-pre-wrap break-words">{m.body}</p>
                            <p className={`mt-1 text-right text-[11px] ${mine ? 'text-indigo-200' : 'text-slate-400'}`}>
                              {timeOf(m.createdAt)}
                            </p>
                          </div>
                        </div>
                        {mine && m.id === lastMineId && m.readAt && (
                          <p className="mt-1 text-right text-xs text-slate-400">Seen</p>
                        )}
                      </div>
                    )
                  })
                )}
              </div>

              {/* Input */}
              <div className="border-t border-slate-100 bg-white p-3 md:p-4">
                {sendError && <p className="mb-2 text-sm font-semibold text-red-600">{sendError}</p>}
                <div className="flex items-end gap-3">
                  <textarea
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={onKeyDown}
                    maxLength={2000}
                    rows={1}
                    placeholder={`Message ${activeName}...`}
                    className="max-h-32 min-h-[48px] flex-1 resize-none rounded-2xl border border-slate-200 bg-white px-4 py-3 outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
                  />
                  <button
                    onClick={send}
                    disabled={!draft.trim() || sending}
                    className="h-12 rounded-2xl bg-indigo-600 px-6 font-semibold text-white shadow-lg shadow-indigo-300/40 transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Send
                  </button>
                </div>
                <p className="mt-1 hidden text-xs text-slate-400 md:block">Enter to send · Shift + Enter for a new line</p>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  )
}

export default Chat