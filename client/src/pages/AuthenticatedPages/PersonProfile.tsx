import { useCallback, useEffect, useState } from 'react'
import { Link, Navigate, useNavigate, useOutletContext, useParams } from 'react-router-dom'
import { useUser } from '@clerk/react'
import { useSupabase } from '../../hooks/useSupabase'
import type { LayoutContext } from '../../hooks/useBadges'
import { loadProfile, loadPublicProfile, sendRequest } from '../../lib/profiles'
import type { NewRequest, PublicProfile } from '../../lib/profiles'
import { loadRequests, swapSkills, updateRequestStatus } from '../../lib/requests'
import type { RequestStatus, SwapRequest } from '../../lib/requests'
import { calcMatch, norm } from '../../lib/match'
import RequestModal from '../../components/RequestModal'
import { useCall } from '../../context/callContext'

type Skills = { teach: string[]; learn: string[] }

const modeInfo: Record<string, { label: string; emoji: string }> = {
  online: { label: 'Online', emoji: '💻' },
  'in-person': { label: 'In person', emoji: '🤝' },
  both: { label: 'Online & in person', emoji: '🌐' },
}

const statusStyle: Record<RequestStatus, { label: string; className: string }> = {
  pending: { label: 'Pending', className: 'bg-amber-100 text-amber-700' },
  accepted: { label: 'Accepted', className: 'bg-emerald-100 text-emerald-700' },
  completed: { label: 'Completed', className: 'bg-violet-100 text-indigo-700' },
  declined: { label: 'Declined', className: 'bg-red-100 text-red-600' },
  cancelled: { label: 'Cancelled', className: 'bg-slate-200 text-slate-600' },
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

function Spinner() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <div className="h-10 w-10 animate-spin rounded-full border-4 border-indigo-200 border-t-indigo-600" />
    </div>
  )
}

function PersonProfile() {
  const { userId } = useParams()
  const { isLoaded, user } = useUser()
  const supabase = useSupabase()
  const navigate = useNavigate()
  const { status: callStatus, startCall } = useCall()
  const { refreshBadges } = useOutletContext<LayoutContext>()
  const myId = user?.id

  const [person, setPerson] = useState<PublicProfile | null | undefined>(undefined)
  const [me, setMe] = useState<Skills>({ teach: [], learn: [] })
  const [swaps, setSwaps] = useState<SwapRequest[]>([])
  const [loadError, setLoadError] = useState('')
  const [attempt, setAttempt] = useState(0)

  const [showModal, setShowModal] = useState(false)
  const [busy, setBusy] = useState(false)
  const [toast, setToast] = useState('')

  useEffect(() => {
    if (!supabase || !myId || !userId || userId === myId) return
    let cancelled = false

    setPerson(undefined)
    setLoadError('')

    Promise.all([
      loadPublicProfile(supabase, userId),
      loadProfile(supabase, myId),
      loadRequests(supabase, myId),
    ])
      .then(([p, mine, all]) => {
        if (cancelled) return
        setPerson(p)
        setMe({ teach: mine?.teach ?? [], learn: mine?.learn ?? [] })
        setSwaps(all.filter((r) => r.other.userId === userId))
      })
      .catch((err) => {
        console.error(err)
        if (!cancelled) setLoadError('Could not load this profile. Check your connection and try again.')
      })

    return () => {
      cancelled = true
    }
  }, [supabase, myId, userId, attempt])

  const reloadSwaps = useCallback(async () => {
    if (!supabase || !myId || !userId) return
    const all = await loadRequests(supabase, myId)
    setSwaps(all.filter((r) => r.other.userId === userId))
  }, [supabase, myId, userId])

  const showToast = (message: string) => {
    setToast(message)
    setTimeout(() => setToast(''), 3000)
  }

  const act = async (r: SwapRequest, status: RequestStatus, message: string) => {
    if (!supabase) return
    setBusy(true)
    try {
      await updateRequestStatus(supabase, r.id, status)
      await reloadSwaps()
      refreshBadges()
      showToast(message)
    } catch (err) {
      console.error(err)
      showToast(`⚠ ${err instanceof Error ? err.message : 'Something went wrong.'}`)
    } finally {
      setBusy(false)
    }
  }

  const handleSend = async (input: NewRequest) => {
    if (!supabase) throw new Error('Still connecting. Try again in a moment.')
    await sendRequest(supabase, input)
    await reloadSwaps()
    setShowModal(false)
    showToast('✓ Request sent')
  }

  // Opening your own profile goes to the editable page
  if (userId && userId === myId) return <Navigate to="/profile" replace />

  if (loadError) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 px-6 text-center">
        <p className="text-lg font-semibold text-[#14104a]">{loadError}</p>
        <button
          onClick={() => setAttempt((n) => n + 1)}
          className="rounded-xl bg-indigo-600 px-6 py-3 font-semibold text-white hover:bg-indigo-700"
        >
          Try again
        </button>
      </div>
    )
  }

  if (!isLoaded || person === undefined) return <Spinner />

  if (person === null) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 px-6 text-center">
        <p className="text-5xl">🕵️</p>
        <h1 className="text-2xl font-bold text-[#14104a]">Profile not found</h1>
        <p className="max-w-md text-slate-500">
          This member has not set up their profile yet, or the link is not valid.
        </p>
        <button
          onClick={() => navigate(-1)}
          className="mt-2 rounded-xl bg-indigo-600 px-6 py-3 font-semibold text-white hover:bg-indigo-700"
        >
          Go back
        </button>
      </div>
    )
  }

  /* ---------- Relationship with this person ---------- */
  const name = person.fullName || 'SkillSwap member'
  const match = calcMatch(me, person)
  const pending = swaps.find((r) => r.status === 'pending')
  const isFriend = swaps.some((r) => r.status === 'accepted' || r.status === 'completed')
  const mode = modeInfo[person.mode]
  const hasMySkills = me.teach.length > 0 || me.learn.length > 0

  return (
    <div className="relative overflow-hidden font-sans text-slate-900">
      <div className="pointer-events-none absolute -right-40 -top-20 h-[460px] w-[640px] rounded-full bg-violet-200/60 blur-3xl" />
      <div className="pointer-events-none absolute -left-32 top-[520px] h-72 w-96 rounded-full bg-emerald-100/70 blur-3xl" />

      {toast && (
        <div
          className={`fixed left-1/2 top-24 z-[60] -translate-x-1/2 rounded-full px-6 py-3 font-semibold text-white shadow-xl ${
            toast.startsWith('⚠') ? 'bg-red-600' : 'bg-emerald-600'
          }`}
        >
          {toast}
        </div>
      )}

      {showModal && (
        <RequestModal
          person={person}
          me={me}
          onClose={() => setShowModal(false)}
          onSubmit={handleSend}
        />
      )}

      <main className="relative z-10 mx-auto max-w-5xl px-6 py-10">
        <button
          onClick={() => navigate(-1)}
          className="mb-5 font-semibold text-indigo-600 hover:underline"
        >
          ← Back
        </button>

        {/* Header card */}
        <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xl shadow-indigo-100/60 md:p-10">
          <div className="flex flex-col items-center gap-6 text-center md:flex-row md:text-left">
            {person.imageUrl ? (
              <img
                src={person.imageUrl}
                alt={name}
                className="h-32 w-32 shrink-0 rounded-full border-4 border-violet-100 object-cover shadow-lg md:h-40 md:w-40"
              />
            ) : (
              <div className="flex h-32 w-32 shrink-0 items-center justify-center rounded-full border-4 border-violet-100 bg-violet-100 text-5xl font-bold text-indigo-700 md:h-40 md:w-40">
                {name.charAt(0).toUpperCase()}
              </div>
            )}

            <div className="min-w-0 flex-1">
              <h1 className="text-3xl font-extrabold tracking-tight text-[#14104a] md:text-5xl">{name}</h1>
              {person.username && (
                <p className="mt-1 text-lg font-semibold text-indigo-600">@{person.username}</p>
              )}
              {person.headline && <p className="mt-2 text-lg text-slate-500">{person.headline}</p>}

              <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-sm md:justify-start">
                {person.location && (
                  <span className="rounded-full bg-slate-100 px-3 py-1 font-medium text-slate-600">
                    📍 {person.location}
                  </span>
                )}
                {mode && (
                  <span className="rounded-full bg-violet-100 px-3 py-1 font-medium text-indigo-700">
                    {mode.emoji} {mode.label}
                  </span>
                )}
                {isFriend && (
                  <span className="rounded-full bg-emerald-100 px-3 py-1 font-semibold text-emerald-700">
                    ✓ Friends
                  </span>
                )}
                {hasMySkills && (
                  <span className="rounded-full bg-violet-100 px-3 py-1 font-bold text-indigo-700">
                    {match.percent}% match
                  </span>
                )}
              </div>
            </div>

            {/* Actions */}
            <div className="flex shrink-0 flex-col gap-3">
             {isFriend ? (
  <>
    <Link
      to={`/chat/${person.userId}`}
      className="rounded-xl bg-indigo-600 px-6 py-3 text-center font-semibold text-white shadow-lg shadow-indigo-300/50 transition hover:bg-indigo-700"
    >
      💬 Message
    </Link>
    <button
      onClick={() =>
        startCall({
          userId: person.userId,
          name,
          imageUrl: person.imageUrl,
          username: person.username || undefined,
        })
      }
      disabled={callStatus !== 'idle' && callStatus !== 'ended'}
      className="rounded-xl border-2 border-indigo-200 px-6 py-3 font-semibold text-indigo-700 transition hover:border-indigo-400 hover:bg-violet-50 disabled:cursor-not-allowed disabled:opacity-50"
    >
      📞 Call
    </button>
  </>
) : pending?.direction === 'received' ? (
                <>
                  <button
                    disabled={busy}
                    onClick={() => act(pending, 'accepted', `✓ You accepted ${name}'s request`)}
                    className="rounded-xl bg-indigo-600 px-6 py-3 font-semibold text-white shadow-lg shadow-indigo-300/50 transition hover:bg-indigo-700 disabled:opacity-60"
                  >
                    Accept request
                  </button>
                  <button
                    disabled={busy}
                    onClick={() => act(pending, 'declined', `You declined ${name}'s request`)}
                    className="rounded-xl border-2 border-slate-200 px-6 py-3 font-semibold text-slate-600 transition hover:border-red-300 hover:text-red-600 disabled:opacity-60"
                  >
                    Decline
                  </button>
                </>
              ) : pending?.direction === 'sent' ? (
                <>
                  <p className="rounded-xl bg-amber-50 px-5 py-3 text-center font-semibold text-amber-700">
                    ⏳ Request sent
                  </p>
                  <button
                    disabled={busy}
                    onClick={() => act(pending, 'cancelled', 'Request cancelled')}
                    className="rounded-xl border-2 border-slate-200 px-6 py-2.5 font-semibold text-slate-600 transition hover:border-red-300 hover:text-red-600 disabled:opacity-60"
                  >
                    Cancel request
                  </button>
                </>
              ) : (
                <button
                  onClick={() => setShowModal(true)}
                  className="rounded-xl bg-indigo-600 px-6 py-3 font-semibold text-white shadow-lg shadow-indigo-300/50 transition hover:bg-indigo-700"
                >
                  Request swap
                </button>
              )}
            </div>
          </div>
        </section>

        {/* Message from them, if they have a pending request to you */}
        {pending?.direction === 'received' && pending.message && (
          <section className="mt-6 rounded-2xl border border-indigo-100 bg-violet-50 p-5">
            <p className="font-bold text-[#14104a]">{name} sent you a request</p>
            <p className="mt-1 text-slate-600">
              They offer <b>{swapSkills(pending).theyTeach}</b> and would like to learn{' '}
              <b>{swapSkills(pending).youTeach}</b>.
            </p>
            <p className="mt-3 border-l-4 border-indigo-200 pl-4 text-slate-600">“{pending.message}”</p>
          </section>
        )}

        <div className="mt-6 grid gap-6 lg:grid-cols-5">
          {/* Left: intro */}
          <div className="space-y-6 lg:col-span-2">
            <section className="rounded-2xl border border-slate-200 bg-white p-6">
              <h2 className="text-xl font-bold text-[#14104a]">About</h2>

              {person.bio ? (
                <p className="mt-4 whitespace-pre-line leading-relaxed text-slate-600">{person.bio}</p>
              ) : (
                <p className="mt-4 text-slate-400">No bio yet.</p>
              )}

              <ul className="mt-6 space-y-4 text-[15px]">
                {person.location && (
                  <li className="flex items-start gap-3">
                    <span className="text-xl">📍</span>
                    <span className="text-slate-600">Lives in <b>{person.location}</b></span>
                  </li>
                )}
                {mode && (
                  <li className="flex items-start gap-3">
                    <span className="text-xl">{mode.emoji}</span>
                    <span className="text-slate-600">Swaps skills: <b>{mode.label}</b></span>
                  </li>
                )}
                {person.availability.length > 0 && (
                  <li className="flex items-start gap-3">
                    <span className="text-xl">🕒</span>
                    <span className="text-slate-600">Available: <b>{person.availability.join(', ')}</b></span>
                  </li>
                )}
                {person.website && (
                  <li className="flex items-start gap-3">
                    <span className="text-xl">🔗</span>
                    <a
                      href={person.website}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="break-all font-medium text-indigo-600 hover:underline"
                    >
                      {person.website.replace(/^https?:\/\//, '')}
                    </a>
                  </li>
                )}
              </ul>
            </section>

            {/* Swap history */}
            {swaps.length > 0 && (
              <section className="rounded-2xl border border-slate-200 bg-white p-6">
                <h2 className="text-xl font-bold text-[#14104a]">Your swaps together</h2>
                <ul className="mt-4 space-y-3">
                  {swaps.map((r) => {
                    const s = swapSkills(r)
                    const badge = statusStyle[r.status]
                    return (
                      <li key={r.id} className="rounded-xl border border-slate-200 p-4">
                        <div className="flex items-center justify-between gap-2">
                          <span className={`rounded-full px-3 py-1 text-xs font-bold ${badge.className}`}>
                            {badge.label}
                          </span>
                          <span className="text-xs text-slate-400">{timeAgo(r.createdAt)}</span>
                        </div>
                        <p className="mt-2 text-sm text-slate-600">
                          {r.direction === 'sent' ? 'You asked for' : 'They asked for'}{' '}
                          <b>{r.direction === 'sent' ? s.theyTeach : s.youTeach}</b>
                          {', offering '}
                          <b>{r.direction === 'sent' ? s.youTeach : s.theyTeach}</b>
                        </p>
                      </li>
                    )
                  })}
                </ul>
              </section>
            )}
          </div>

          {/* Right: skills */}
          <div className="space-y-6 lg:col-span-3">
            <section className="rounded-2xl border border-slate-200 bg-white p-6">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-bold text-[#14104a]">🎓 Can teach</h2>
                <span className="rounded-full bg-sky-100 px-3 py-1 text-sm font-bold text-sky-700">
                  {person.teach.length}
                </span>
              </div>
              {person.teach.length ? (
                <div className="mt-5 flex flex-wrap gap-3">
                  {person.teach.map((s) => {
                    const hit = match.learnable.includes(norm(s))
                    return (
                      <span
                        key={s}
                        className={`rounded-2xl px-5 py-3 font-semibold ${
                          hit
                            ? 'bg-emerald-100 text-emerald-700 ring-1 ring-emerald-300'
                            : 'bg-sky-50 text-sky-700 ring-1 ring-sky-100'
                        }`}
                      >
                        {hit && '✓ '}
                        {s}
                      </span>
                    )
                  })}
                </div>
              ) : (
                <p className="mt-4 text-slate-400">Nothing listed yet.</p>
              )}
              {hasMySkills && match.learnable.length > 0 && (
                <p className="mt-4 text-sm font-semibold text-emerald-600">
                  ✓ Skills you want to learn
                </p>
              )}
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-6">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-bold text-[#14104a]">🎯 Wants to learn</h2>
                <span className="rounded-full bg-pink-100 px-3 py-1 text-sm font-bold text-pink-700">
                  {person.learn.length}
                </span>
              </div>
              {person.learn.length ? (
                <div className="mt-5 flex flex-wrap gap-3">
                  {person.learn.map((s) => {
                    const hit = match.teachable.includes(norm(s))
                    return (
                      <span
                        key={s}
                        className={`rounded-2xl px-5 py-3 font-semibold ${
                          hit
                            ? 'bg-emerald-100 text-emerald-700 ring-1 ring-emerald-300'
                            : 'bg-pink-50 text-pink-700 ring-1 ring-pink-100'
                        }`}
                      >
                        {hit && '✓ '}
                        {s}
                      </span>
                    )
                  })}
                </div>
              ) : (
                <p className="mt-4 text-slate-400">Nothing listed yet.</p>
              )}
              {hasMySkills && match.teachable.length > 0 && (
                <p className="mt-4 text-sm font-semibold text-emerald-600">
                  ✓ Skills you can teach them
                </p>
              )}
            </section>

            {match.mutual && (
              <section className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-center font-semibold text-emerald-700">
                🤝 Perfect swap: you can help each other
              </section>
            )}
          </div>
        </div>
      </main>
    </div>
  )
}

export default PersonProfile