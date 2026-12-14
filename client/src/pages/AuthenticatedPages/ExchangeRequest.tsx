import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useUser } from '@clerk/react'
import { useSupabase } from '../../hooks/useSupabase'
import { loadRequests, swapSkills, updateRequestStatus } from '../../lib/requests'
import type { RequestStatus, SwapRequest } from '../../lib/requests'

type Direction = 'received' | 'sent'
type Filter = 'all' | 'pending' | 'accepted' | 'completed' | 'closed'

const statusStyle: Record<RequestStatus, { label: string; className: string }> = {
  pending: { label: 'Pending', className: 'bg-amber-100 text-amber-700' },
  accepted: { label: 'Accepted', className: 'bg-emerald-100 text-emerald-700' },
  completed: { label: 'Completed', className: 'bg-violet-100 text-indigo-700' },
  declined: { label: 'Declined', className: 'bg-red-100 text-red-600' },
  cancelled: { label: 'Cancelled', className: 'bg-slate-200 text-slate-600' },
}

const filters: { value: Filter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'pending', label: 'Pending' },
  { value: 'accepted', label: 'Accepted' },
  { value: 'completed', label: 'Completed' },
  { value: 'closed', label: 'Declined / cancelled' },
]

function matchesFilter(status: RequestStatus, filter: Filter) {
  if (filter === 'all') return true
  if (filter === 'closed') return status === 'declined' || status === 'cancelled'
  return status === filter
}

function timeAgo(iso: string) {
  const minutes = Math.floor((Date.now() - new Date(iso).getTime()) / 60000)
  if (minutes < 1) return 'Just now'
  if (minutes < 60) return `${minutes} min ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} hour${hours === 1 ? '' : 's'} ago`
  const days = Math.floor(hours / 24)
  if (days < 7) return `${days} day${days === 1 ? '' : 's'} ago`
  return new Date(iso).toLocaleDateString()
}

function Avatar({ name, src }: { name: string; src: string }) {
  if (src) {
    return <img src={src} alt={name} className="h-14 w-14 shrink-0 rounded-full object-cover" />
  }
  return (
    <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-violet-100 text-xl font-bold text-indigo-700">
      {name.charAt(0).toUpperCase()}
    </div>
  )
}

function ExchangeRequest() {
  const { isLoaded, user } = useUser()
  const supabase = useSupabase()

  const [requests, setRequests] = useState<SwapRequest[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [attempt, setAttempt] = useState(0)

  const [tab, setTab] = useState<Direction>('received')
  const [filter, setFilter] = useState<Filter>('all')
  const [busyId, setBusyId] = useState<number | null>(null)
  const [toast, setToast] = useState('')

  useEffect(() => {
    if (!supabase || !user) return
    let cancelled = false

    setLoading(true)
    setLoadError('')

    loadRequests(supabase, user.id)
      .then((list) => {
        if (!cancelled) setRequests(list)
      })
      .catch((err) => {
        console.error(err)
        if (!cancelled) setLoadError('Could not load your requests. Check your connection and try again.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [supabase, user, attempt])

  const showToast = (message: string) => {
    setToast(message)
    setTimeout(() => setToast(''), 3000)
  }

  const act = async (r: SwapRequest, status: RequestStatus, message: string) => {
    if (!supabase) return
    setBusyId(r.id)
    try {
      await updateRequestStatus(supabase, r.id, status)
      setRequests((prev) => prev.map((x) => (x.id === r.id ? { ...x, status } : x)))
      showToast(message)
    } catch (err) {
      console.error(err)
      showToast(`⚠ ${err instanceof Error ? err.message : 'Something went wrong.'}`)
    } finally {
      setBusyId(null)
    }
  }

  if (!isLoaded) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-indigo-200 border-t-indigo-600" />
      </div>
    )
  }

  const receivedPending = requests.filter((r) => r.direction === 'received' && r.status === 'pending').length
  const sentPending = requests.filter((r) => r.direction === 'sent' && r.status === 'pending').length
  const accepted = requests.filter((r) => r.status === 'accepted').length
  const completed = requests.filter((r) => r.status === 'completed').length

  const stats = [
    { label: 'Waiting for your reply', value: receivedPending, emoji: '📥', bg: 'bg-amber-100' },
    { label: 'Waiting for their reply', value: sentPending, emoji: '📤', bg: 'bg-sky-100' },
    { label: 'Active swaps', value: accepted, emoji: '🤝', bg: 'bg-emerald-100' },
    { label: 'Completed swaps', value: completed, emoji: '✅', bg: 'bg-violet-100' },
  ]

  const list = requests.filter((r) => r.direction === tab && matchesFilter(r.status, filter))

  return (
    <div className="relative overflow-hidden font-sans text-slate-900">
      <div className="pointer-events-none absolute -right-40 -top-20 h-[460px] w-[640px] rounded-full bg-violet-200/60 blur-3xl" />
      <div className="pointer-events-none absolute -left-32 top-[520px] h-72 w-96 rounded-full bg-emerald-100/70 blur-3xl" />

      {toast && (
        <div
          className={`fixed left-1/2 top-24 z-50 -translate-x-1/2 rounded-full px-6 py-3 font-semibold text-white shadow-xl ${
            toast.startsWith('⚠') ? 'bg-red-600' : 'bg-emerald-600'
          }`}
        >
          {toast}
        </div>
      )}

      <main className="relative z-10 mx-auto max-w-5xl px-6 py-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-4xl font-extrabold tracking-tight text-[#14104a] md:text-5xl">
              Exchange requests
            </h1>
            <p className="mt-2 text-lg text-slate-500">
              Manage the swaps you have sent and received.
            </p>
          </div>
          <button
            onClick={() => setAttempt((n) => n + 1)}
            className="rounded-xl border-2 border-slate-200 bg-white px-5 py-2.5 font-semibold text-slate-600 transition hover:border-indigo-300 hover:text-indigo-600"
          >
            ↻ Refresh
          </button>
        </div>

        {/* Stats */}
        <section className="mt-8 grid grid-cols-2 gap-5 md:grid-cols-4">
          {stats.map((s) => (
            <div key={s.label} className="rounded-2xl border border-slate-200 bg-white/80 p-5 shadow-sm">
              <div className={`flex h-12 w-12 items-center justify-center rounded-xl text-2xl ${s.bg}`}>
                {s.emoji}
              </div>
              <p className="mt-4 text-3xl font-extrabold text-[#14104a]">{s.value}</p>
              <p className="text-sm text-slate-500">{s.label}</p>
            </div>
          ))}
        </section>

        {/* Tabs + filters */}
        <section className="mt-8 rounded-2xl border border-slate-200 bg-white/80 p-5">
          <div className="flex flex-wrap gap-3">
            {(['received', 'sent'] as Direction[]).map((d) => {
              const count = requests.filter((r) => r.direction === d && r.status === 'pending').length
              return (
                <button
                  key={d}
                  onClick={() => setTab(d)}
                  className={`flex items-center gap-2 rounded-xl px-6 py-3 font-semibold transition ${
                    tab === d
                      ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-300/40'
                      : 'bg-slate-100 text-slate-600 hover:bg-violet-100 hover:text-indigo-700'
                  }`}
                >
                  {d === 'received' ? '📥 Received' : '📤 Sent'}
                  {count > 0 && (
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                        tab === d ? 'bg-white text-indigo-700' : 'bg-indigo-600 text-white'
                      }`}
                    >
                      {count}
                    </span>
                  )}
                </button>
              )
            })}
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            {filters.map((f) => (
              <button
                key={f.value}
                onClick={() => setFilter(f.value)}
                className={`rounded-full border-2 px-4 py-1.5 text-sm font-semibold transition ${
                  filter === f.value
                    ? 'border-indigo-600 bg-indigo-600 text-white'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-indigo-300'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </section>

        {/* Content */}
        {loading ? (
          <div className="mt-16 flex justify-center">
            <div className="h-10 w-10 animate-spin rounded-full border-4 border-indigo-200 border-t-indigo-600" />
          </div>
        ) : loadError ? (
          <div className="mt-6 rounded-2xl border border-red-200 bg-red-50 p-8 text-center">
            <p className="font-semibold text-red-700">{loadError}</p>
            <button
              onClick={() => setAttempt((n) => n + 1)}
              className="mt-4 rounded-xl bg-indigo-600 px-6 py-3 font-semibold text-white transition hover:bg-indigo-700"
            >
              Try again
            </button>
          </div>
        ) : list.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-white/70 p-12 text-center">
            <p className="text-5xl">📭</p>
            <h2 className="mt-4 text-xl font-bold text-[#14104a]">No requests here</h2>
            <p className="mt-2 text-slate-500">
              {requests.length === 0
                ? 'Find someone to swap skills with and send your first request.'
                : 'Nothing to show for this tab and filter.'}
            </p>
            <Link
              to="/discover"
              className="mt-5 inline-block rounded-xl bg-indigo-600 px-6 py-3 font-semibold text-white transition hover:bg-indigo-700"
            >
              Discover people
            </Link>
          </div>
        ) : (
          <ul className="mt-6 space-y-5">
            {list.map((r) => {
              const badge = statusStyle[r.status]
              const { theyTeach, youTeach } = swapSkills(r)
              const name = r.other.fullName || 'SkillSwap member'
              const busy = busyId === r.id

              return (
                <li
                  key={r.id}
                  className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:shadow-lg hover:shadow-indigo-100"
                >
                  {/* Header */}
                  <div className="flex items-start gap-4">
                    <Link to={`/people/${r.other.userId}`} aria-label={`View ${name}'s profile`}>
                      <Avatar name={name} src={r.other.imageUrl} />
                    </Link>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        <h2 className="text-lg font-bold text-[#14104a]">
                         <Link to={`/people/${r.other.userId}`} className="hover:text-indigo-600 hover:underline">
                         {name}
                        </Link>
                        </h2>
                        {r.other.username && (
                          <span className="text-sm font-medium text-indigo-600">@{r.other.username}</span>
                        )}
                        <span className={`rounded-full px-3 py-1 text-xs font-bold ${badge.className}`}>
                          {badge.label}
                        </span>
                      </div>
                      <p className="truncate text-sm text-slate-500">{r.other.headline}</p>
                    </div>
                    <p className="shrink-0 text-xs text-slate-400">{timeAgo(r.createdAt)}</p>
                  </div>

                  {/* The swap */}
                  <div className="mt-5 grid items-center gap-3 rounded-xl bg-violet-50 p-4 sm:grid-cols-[1fr_auto_1fr]">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wide text-slate-400">They teach you</p>
                      <p className="mt-1 inline-block rounded-full bg-sky-100 px-3 py-1 font-semibold text-sky-700">
                        🎓 {theyTeach}
                      </p>
                    </div>
                    <span className="text-center text-2xl text-indigo-400">⇄</span>
                    <div className="sm:text-right">
                      <p className="text-xs font-bold uppercase tracking-wide text-slate-400">You teach them</p>
                      <p className="mt-1 inline-block rounded-full bg-pink-100 px-3 py-1 font-semibold text-pink-700">
                        🎯 {youTeach}
                      </p>
                    </div>
                  </div>

                  {r.message && (
                    <p className="mt-4 rounded-xl border-l-4 border-indigo-200 bg-slate-50 px-4 py-3 text-slate-600">
                      “{r.message}”
                    </p>
                  )}

                  {/* Actions */}
                  <div className="mt-5 flex flex-wrap items-center gap-3">
                    {r.direction === 'received' && r.status === 'pending' && (
                      <>
                        <button
                          disabled={busy}
                          onClick={() => act(r, 'accepted', `✓ You accepted ${name}'s request`)}
                          className="rounded-xl bg-indigo-600 px-6 py-2.5 font-semibold text-white shadow-lg shadow-indigo-300/40 transition hover:bg-indigo-700 disabled:opacity-60"
                        >
                          Accept
                        </button>
                        <button
                          disabled={busy}
                          onClick={() => act(r, 'declined', `You declined ${name}'s request`)}
                          className="rounded-xl border-2 border-slate-200 px-6 py-2.5 font-semibold text-slate-600 transition hover:border-red-300 hover:text-red-600 disabled:opacity-60"
                        >
                          Decline
                        </button>
                      </>
                    )}

                    {r.direction === 'sent' && r.status === 'pending' && (
                      <button
                        disabled={busy}
                        onClick={() => act(r, 'cancelled', 'Request cancelled')}
                        className="rounded-xl border-2 border-slate-200 px-6 py-2.5 font-semibold text-slate-600 transition hover:border-red-300 hover:text-red-600 disabled:opacity-60"
                      >
                        Cancel request
                      </button>
                    )}

                    {r.status === 'accepted' && (
                      <>
                        <button
                          disabled={busy}
                          onClick={() => act(r, 'completed', `🎉 Swap with ${name} completed`)}
                          className="rounded-xl bg-emerald-600 px-6 py-2.5 font-semibold text-white shadow-lg shadow-emerald-300/40 transition hover:bg-emerald-700 disabled:opacity-60"
                        >
                          Mark as completed
                        </button>
                        <Link
                          to={`/chat/${r.other.userId}`}
                          className="rounded-xl border-2 border-indigo-200 bg-white px-6 py-2.5 font-semibold text-indigo-700 transition hover:border-indigo-400"
                        >
                          💬 Message
                        </Link>
                      </>
                    )}

                    {r.status === 'completed' && (
                      <>
                        <p className="text-sm font-medium text-indigo-600">
                          ✅ This swap is done. Great job learning together!
                        </p>
                        <Link
                          to={`/chat/${r.other.userId}`}
                          className="rounded-xl border-2 border-indigo-200 bg-white px-5 py-2 text-sm font-semibold text-indigo-700 transition hover:border-indigo-400"
                        >
                          💬 Message
                        </Link>
                      </>
                    )}

                    {(r.status === 'declined' || r.status === 'cancelled') && (
                      <p className="text-sm text-slate-400">This request is closed.</p>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </main>
    </div>
  )
}

export default ExchangeRequest