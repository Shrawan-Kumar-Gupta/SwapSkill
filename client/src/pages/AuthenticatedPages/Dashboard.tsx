import { useEffect, useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import { useUser } from '@clerk/react'
import { useSupabase } from '../../hooks/useSupabase'
import type { LayoutContext } from '../../hooks/useBadges'
import { loadPeople, loadProfile } from '../../lib/profiles'
import type { ProfileFields, PublicProfile } from '../../lib/profiles'
import { loadRequests, swapSkills } from '../../lib/requests'
import type { RequestStatus, SwapRequest } from '../../lib/requests'
import { calcMatch } from '../../lib/match'

const statusStyle: Record<RequestStatus, { label: string; className: string }> = {
  pending: { label: 'Pending', className: 'bg-amber-100 text-amber-700' },
  accepted: { label: 'Accepted', className: 'bg-emerald-100 text-emerald-700' },
  completed: { label: 'Completed', className: 'bg-violet-100 text-indigo-700' },
  declined: { label: 'Declined', className: 'bg-red-100 text-red-600' },
  cancelled: { label: 'Cancelled', className: 'bg-slate-200 text-slate-600' },
}

const emptyProfile: ProfileFields = {
  username: '',
  headline: '',
  location: '',
  bio: '',
  mode: '',
  availability: [],
  teach: [],
  learn: [],
  website: '',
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

function Dashboard() {
  const { isLoaded, user } = useUser()
  const supabase = useSupabase()
  const { unreadMessages } = useOutletContext<LayoutContext>()

  const [profile, setProfile] = useState<ProfileFields>(emptyProfile)
  const [people, setPeople] = useState<PublicProfile[]>([])
  const [requests, setRequests] = useState<SwapRequest[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!supabase || !user) return
    let cancelled = false

    setLoading(true)
    setLoadError('')

    Promise.all([
      loadProfile(supabase, user.id),
      loadPeople(supabase, user.id),
      loadRequests(supabase, user.id),
    ])
      .then(([mine, list, reqs]) => {
        if (cancelled) return
        setProfile(mine ?? emptyProfile)
        setPeople(list)
        setRequests(reqs)
      })
      .catch((err) => {
        console.error(err)
        if (!cancelled) setLoadError(err instanceof Error ? err.message : 'Could not load your dashboard.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [supabase, user, attempt])

  if (!isLoaded || !user) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-indigo-200 border-t-indigo-600" />
      </div>
    )
  }

  /* ---------- Real numbers ---------- */
  const friendIds = new Set(
    requests
      .filter((r) => r.status === 'accepted' || r.status === 'completed')
      .map((r) => r.other.userId),
  )
  const waitingForYou = requests.filter((r) => r.direction === 'received' && r.status === 'pending').length
  const activeSwaps = requests.filter((r) => r.status === 'accepted').length
  const completedSwaps = requests.filter((r) => r.status === 'completed').length

  const stats = [
    { label: 'Friends', value: friendIds.size, emoji: '👥', bg: 'bg-violet-100', to: '/profile' },
    { label: 'Requests waiting for you', value: waitingForYou, emoji: '📥', bg: 'bg-amber-100', to: '/requests' },
    { label: 'Active swaps', value: activeSwaps, emoji: '🤝', bg: 'bg-emerald-100', to: '/requests' },
    { label: 'Completed swaps', value: completedSwaps, emoji: '✅', bg: 'bg-sky-100', to: '/requests' },
    { label: 'Unread messages', value: unreadMessages, emoji: '💬', bg: 'bg-pink-100', to: '/chat' },
  ]

  const hasSkills = profile.teach.length > 0 || profile.learn.length > 0

  const topMatches = people
    .map((person) => ({ person, match: calcMatch(profile, person) }))
    .filter((x) => x.match.percent > 0)
    .sort((a, b) => b.match.percent - a.match.percent)
    .slice(0, 3)

  const recent = requests.slice(0, 4)

  const completeness = [
    user.hasImage,
    /^[a-z0-9_]{3,20}$/.test(profile.username),
    profile.headline.trim().length >= 3,
    profile.location.trim().length >= 2,
    profile.bio.trim().length >= 30,
    profile.mode !== '',
    profile.availability.length > 0,
    profile.teach.length > 0,
    profile.learn.length > 0,
  ]
  const percent = Math.round((completeness.filter(Boolean).length / completeness.length) * 100)

  return (
    <div className="relative overflow-hidden font-sans text-slate-900">
      <div className="pointer-events-none absolute -right-40 -top-20 h-[460px] w-[640px] rounded-full bg-violet-200/60 blur-3xl" />
      <div className="pointer-events-none absolute -left-32 top-[520px] h-72 w-96 rounded-full bg-emerald-100/70 blur-3xl" />

      <main className="relative z-10 mx-auto max-w-7xl px-6 py-10">
        {/* Welcome banner */}
        <section className="flex flex-col items-start justify-between gap-6 rounded-3xl bg-gradient-to-r from-indigo-600 to-purple-600 p-8 text-white shadow-2xl shadow-indigo-300/50 md:flex-row md:items-center">
          <div className="flex items-center gap-5">
            <img
              src={user.imageUrl}
              alt="Your profile"
              className="h-20 w-20 rounded-full border-4 border-white/70 object-cover"
            />
            <div>
              <p className="text-indigo-100">Welcome back 👋</p>
              <h1 className="text-3xl font-extrabold tracking-tight md:text-4xl">
                {user.firstName ?? 'Learner'}
              </h1>
              <p className="text-sm text-indigo-100">
                {profile.username ? `@${profile.username}` : user.primaryEmailAddress?.emailAddress}
              </p>
            </div>
          </div>
          <Link
            to="/discover"
            className="rounded-xl bg-white px-6 py-3 font-semibold text-indigo-700 transition hover:bg-indigo-50"
          >
            Find a new match →
          </Link>
        </section>

        {loading ? (
          <div className="mt-16 flex justify-center">
            <div className="h-10 w-10 animate-spin rounded-full border-4 border-indigo-200 border-t-indigo-600" />
          </div>
        ) : loadError ? (
          <div className="mt-8 rounded-2xl border border-red-200 bg-red-50 p-8 text-center">
            <p className="font-semibold text-red-700">{loadError}</p>
            <p className="mt-1 text-sm text-red-600">Open /debug to find out which connection is failing.</p>
            <button
              onClick={() => setAttempt((n) => n + 1)}
              className="mt-4 rounded-xl bg-indigo-600 px-6 py-3 font-semibold text-white transition hover:bg-indigo-700"
            >
              Try again
            </button>
          </div>
        ) : (
          <>
            {/* Profile completeness prompt */}
            {percent < 100 && (
              <section className="mt-6 flex flex-col gap-3 rounded-2xl border border-indigo-100 bg-violet-50 p-5 md:flex-row md:items-center md:justify-between">
                <div className="flex-1">
                  <p className="font-bold text-[#14104a]">Your profile is {percent}% complete</p>
                  <div className="mt-2 h-2.5 max-w-md overflow-hidden rounded-full bg-white">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-purple-500"
                      style={{ width: `${percent}%` }}
                    />
                  </div>
                  <p className="mt-2 text-sm text-slate-500">
                    A complete profile gets better matches and more replies.
                  </p>
                </div>
                <Link
                  to="/profile"
                  className="rounded-xl bg-indigo-600 px-5 py-2.5 text-center font-semibold text-white transition hover:bg-indigo-700"
                >
                  Complete profile
                </Link>
              </section>
            )}

            {/* Stats */}
            <section className="mt-6 grid grid-cols-2 gap-5 md:grid-cols-5">
              {stats.map((s) => (
                <Link
                  key={s.label}
                  to={s.to}
                  className="rounded-2xl border border-slate-200 bg-white/80 p-5 shadow-sm transition hover:-translate-y-1 hover:shadow-lg hover:shadow-indigo-100"
                >
                  <div className={`flex h-12 w-12 items-center justify-center rounded-xl text-2xl ${s.bg}`}>
                    {s.emoji}
                  </div>
                  <p className="mt-4 text-3xl font-extrabold text-[#14104a]">{s.value}</p>
                  <p className="text-sm text-slate-500">{s.label}</p>
                </Link>
              ))}
            </section>

            <div className="mt-8 grid gap-8 lg:grid-cols-3">
              <div className="space-y-8 lg:col-span-2">
                {/* Top matches */}
                <section className="rounded-2xl border border-slate-200 bg-white/80 p-6">
                  <div className="flex items-center justify-between">
                    <h2 className="text-xl font-bold text-[#14104a]">Your top matches</h2>
                    <Link to="/discover" className="text-sm font-semibold text-indigo-600 hover:underline">
                      See all
                    </Link>
                  </div>

                  {!hasSkills ? (
                    <div className="mt-5 rounded-xl border border-dashed border-slate-300 p-6 text-center">
                      <p className="text-slate-500">Add the skills you teach and want to learn to see your matches.</p>
                      <Link to="/profile" className="mt-2 inline-block font-semibold text-indigo-600 hover:underline">
                        Update my profile →
                      </Link>
                    </div>
                  ) : topMatches.length === 0 ? (
                    <div className="mt-5 rounded-xl border border-dashed border-slate-300 p-6 text-center">
                      <p className="text-slate-500">
                        No matches yet. Matches appear when a member teaches something you want to learn.
                      </p>
                      <Link to="/discover" className="mt-2 inline-block font-semibold text-indigo-600 hover:underline">
                        Browse all members →
                      </Link>
                    </div>
                  ) : (
                    <ul className="mt-5 divide-y divide-slate-100">
                      {topMatches.map(({ person, match }) => {
                        const name = person.fullName || 'SkillSwap member'
                        return (
                          <li key={person.userId} className="flex flex-wrap items-center gap-4 py-4">
                            <Link to={`/people/${person.userId}`}>
                            <Avatar name={name} src={person.imageUrl} size="h-14 w-14" />
                            </Link>
                            <div className="min-w-0 flex-1">
                              <p className="font-semibold text-[#14104a]">
                                {name}
                                {person.username && (
                                  <span className="ml-2 text-sm font-medium text-indigo-600">@{person.username}</span>
                                )}
                              </p>
                              <p className="truncate text-sm text-slate-500">
                                Teaches {person.teach.join(', ') || '-'} · Wants {person.learn.join(', ') || '-'}
                              </p>
                            </div>
                            <span className="rounded-full bg-violet-100 px-3 py-1 text-sm font-bold text-indigo-700">
                              {match.percent}% match
                            </span>
                            <Link
                              to="/people/${person.userId}"
                              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700"
                            >
                              View
                            </Link>
                          </li>
                        )
                      })}
                    </ul>
                  )}
                </section>

                {/* Recent requests */}
                <section className="rounded-2xl border border-slate-200 bg-white/80 p-6">
                  <div className="flex items-center justify-between">
                    <h2 className="text-xl font-bold text-[#14104a]">Recent requests</h2>
                    <Link to="/requests" className="text-sm font-semibold text-indigo-600 hover:underline">
                      Manage
                    </Link>
                  </div>

                  {recent.length === 0 ? (
                    <div className="mt-5 rounded-xl border border-dashed border-slate-300 p-6 text-center">
                      <p className="text-slate-500">No requests yet. Send your first swap request from Discover.</p>
                    </div>
                  ) : (
                    <ul className="mt-5 divide-y divide-slate-100">
                      {recent.map((r) => {
                        const name = r.other.fullName || 'SkillSwap member'
                        const { theyTeach, youTeach } = swapSkills(r)
                        const badge = statusStyle[r.status]
                        return (
                          <li key={r.id} className="flex flex-wrap items-center gap-4 py-4">
                            <Link to={`/people/${r.other.userId}`}>
                              <Avatar name={name} src={r.other.imageUrl} />
                            </Link>
                            <div className="min-w-0 flex-1">
                              <p className="font-semibold text-[#14104a]">
                                {r.direction === 'sent' ? `You asked ${name}` : `${name} asked you`}
                              </p>
                              <p className="truncate text-sm text-slate-500">
                                {theyTeach} ⇄ {youTeach} · {timeAgo(r.createdAt)}
                              </p>
                            </div>
                            <span className={`rounded-full px-3 py-1 text-xs font-bold ${badge.className}`}>
                              {badge.label}
                            </span>
                          </li>
                        )
                      })}
                    </ul>
                  )}
                </section>
              </div>

              {/* Skills */}
              <section className="space-y-6">
                <div className="rounded-2xl border border-slate-200 bg-white/80 p-6">
                  <h2 className="text-xl font-bold text-[#14104a]">🎓 I can teach</h2>
                  {profile.teach.length ? (
                    <div className="mt-4 flex flex-wrap gap-2">
                      {profile.teach.map((s) => (
                        <span key={s} className="rounded-full bg-sky-100 px-3 py-1 text-sm font-medium text-sky-700">
                          {s}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="mt-3 text-sm text-slate-400">Nothing added yet.</p>
                  )}
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white/80 p-6">
                  <h2 className="text-xl font-bold text-[#14104a]">🎯 I want to learn</h2>
                  {profile.learn.length ? (
                    <div className="mt-4 flex flex-wrap gap-2">
                      {profile.learn.map((s) => (
                        <span key={s} className="rounded-full bg-pink-100 px-3 py-1 text-sm font-medium text-pink-700">
                          {s}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="mt-3 text-sm text-slate-400">Nothing added yet.</p>
                  )}
                </div>

                <Link
                  to="/profile"
                  className="block rounded-2xl border-2 border-dashed border-indigo-200 p-4 text-center font-semibold text-indigo-600 transition hover:border-indigo-400 hover:bg-violet-50"
                >
                  + Edit my skills
                </Link>
              </section>
            </div>
          </>
        )}
      </main>
    </div>
  )
}

export default Dashboard