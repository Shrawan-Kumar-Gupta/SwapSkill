import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useUser } from '@clerk/react'
import { useSupabase } from '../../hooks/useSupabase'
import {
  loadOpenRequestReceiverIds,
  loadPeople,
  loadProfile,
  sendRequest,
} from '../../lib/profiles'
import type { NewRequest, PublicProfile } from '../../lib/profiles'
import { calcMatch, norm } from '../../lib/match'

type Skills = { teach: string[]; learn: string[] }

const categories = [
  { name: 'All', skills: [] as string[] },
  {
    name: 'Technology',
    skills: ['react', 'python', 'javascript', 'typescript', 'node.js', 'sql', 'flutter', 'java', 'machine learning'],
  },
  { name: 'Design', skills: ['ui/ux design', 'figma', 'photoshop', 'illustrator'] },
  { name: 'Languages', skills: ['english', 'spanish', 'japanese', 'french', 'hindi', 'nepali'] },
  { name: 'Business', skills: ['marketing', 'business strategy', 'public speaking', 'sales'] },
]

const modeLabel: Record<string, string> = {
  online: 'Online',
  'in-person': 'In person',
  both: 'Online & in person',
}

const selectClass =
  'mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-slate-900 outline-none transition ' +
  'focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100'

const SearchIcon = () => (
  <svg className="h-5 w-5 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
    <circle cx="11" cy="11" r="7" />
    <path d="M20 20l-3.5-3.5" />
  </svg>
)

function Avatar({ name, src }: { name: string; src: string }) {
  if (src) {
    return <img src={src} alt={name} className="h-16 w-16 shrink-0 rounded-full object-cover" />
  }
  return (
    <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-violet-100 text-2xl font-bold text-indigo-700">
      {name.charAt(0).toUpperCase()}
    </div>
  )
}

/* ---------- Request modal ---------- */
function RequestModal({
  person,
  me,
  onClose,
  onSubmit,
}: {
  person: PublicProfile
  me: Skills
  onClose: () => void
  onSubmit: (input: NewRequest) => Promise<void>
}) {
  const match = calcMatch(me, person)
  const [wanted, setWanted] = useState(
    person.teach.find((s) => match.learnable.includes(norm(s))) ?? person.teach[0] ?? '',
  )
  const [offered, setOffered] = useState(
    me.teach.find((s) => match.teachable.includes(norm(s))) ?? me.teach[0] ?? '',
  )
  const [message, setMessage] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')

  const name = person.fullName || 'this member'
  const canSend = wanted !== '' && offered !== ''

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!canSend) return
    setSending(true)
    setError('')
    try {
      await onSubmit({
        receiverId: person.userId,
        skillWanted: wanted,
        skillOffered: offered,
        message: message.trim(),
      })
    } catch (err) {
      console.error(err)
      setError(err instanceof Error ? err.message : 'Could not send the request.')
      setSending(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 px-4"
      onClick={onClose}
    >
      <form
        onSubmit={submit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl md:p-8"
      >
        <div className="flex items-center gap-4">
          <Avatar name={name} src={person.imageUrl} />
          <div>
            <h2 className="text-2xl font-extrabold tracking-tight text-[#14104a]">
              Request a swap
            </h2>
            <p className="text-slate-500">with {name}</p>
          </div>
        </div>

        {me.teach.length === 0 ? (
          <div className="mt-6 rounded-xl bg-amber-50 p-4 text-amber-800">
            You need to list at least one skill you can teach before you can request a swap.{' '}
            <Link to="/profile" className="font-semibold underline">
              Update my profile
            </Link>
          </div>
        ) : person.teach.length === 0 ? (
          <div className="mt-6 rounded-xl bg-amber-50 p-4 text-amber-800">
            {name} has not listed any skills to teach yet.
          </div>
        ) : (
          <>
            <label className="mt-6 block text-sm font-semibold text-slate-700">
              🎯 I want to learn
              <select value={wanted} onChange={(e) => setWanted(e.target.value)} className={selectClass}>
                {person.teach.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </label>

            <label className="mt-4 block text-sm font-semibold text-slate-700">
              🎓 In return I will teach
              <select value={offered} onChange={(e) => setOffered(e.target.value)} className={selectClass}>
                {me.teach.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </label>

            <label className="mt-4 block text-sm font-semibold text-slate-700">
              Message (optional)
              <textarea
                value={message}
                maxLength={300}
                rows={3}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Say hi and suggest when you could meet..."
                className={selectClass}
              />
            </label>
          </>
        )}

        {error && <p className="mt-4 text-sm font-semibold text-red-600">{error}</p>}

        <div className="mt-6 flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border-2 border-slate-200 px-6 py-3 font-semibold text-slate-600 transition hover:border-slate-300"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={!canSend || sending}
            className="rounded-xl bg-indigo-600 px-6 py-3 font-semibold text-white shadow-lg shadow-indigo-300/50 transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {sending ? 'Sending...' : 'Send request'}
          </button>
        </div>
      </form>
    </div>
  )
}

/* ---------- Page ---------- */
function DiscoverPeople() {
  const { isLoaded, user } = useUser()
  const supabase = useSupabase()

  const [people, setPeople] = useState<PublicProfile[]>([])
  const [me, setMe] = useState<Skills>({ teach: [], learn: [] })
  const [openIds, setOpenIds] = useState<string[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [attempt, setAttempt] = useState(0)

  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('All')
  const [sort, setSort] = useState<'match' | 'name'>('match')
  const [mutualOnly, setMutualOnly] = useState(false)

  const [target, setTarget] = useState<PublicProfile | null>(null)
  const [toast, setToast] = useState('')

  useEffect(() => {
    if (!supabase || !user) return
    let cancelled = false

    setLoading(true)
    setLoadError('')

    Promise.all([
      loadPeople(supabase, user.id),
      loadProfile(supabase, user.id),
      loadOpenRequestReceiverIds(supabase, user.id),
    ])
      .then(([list, mine, open]) => {
        if (cancelled) return
        const legacy = (user.unsafeMetadata?.profile ?? {}) as Partial<Skills>
        const source: Partial<Skills> = mine ?? legacy
        setPeople(list)
        setMe({ teach: source.teach ?? [], learn: source.learn ?? [] })
        setOpenIds(open)
      })
      .catch((err) => {
        console.error(err)
        if (!cancelled) setLoadError('Could not load members. Check your connection and try again.')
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

  const handleSend = async (input: NewRequest) => {
    if (!supabase) throw new Error('Still connecting. Try again in a moment.')
    await sendRequest(supabase, input)
    setOpenIds((prev) => [...prev, input.receiverId])
    setTarget(null)
    showToast('✓ Request sent')
  }

  if (!isLoaded) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-indigo-200 border-t-indigo-600" />
      </div>
    )
  }

  const hasSkills = me.teach.length > 0 || me.learn.length > 0
  const activeCategory = categories.find((c) => c.name === category) ?? categories[0]
  const q = norm(query).replace(/^@/, '')

  const results = people
    .map((person) => ({ person, match: calcMatch(me, person) }))
    .filter(({ person, match }) => {
      if (mutualOnly && !match.mutual) return false
      if (
        activeCategory.skills.length &&
        !person.teach.some((s) => activeCategory.skills.includes(norm(s)))
      ) {
        return false
      }
      if (!q) return true
      const haystack = [
        person.fullName,
        person.username,
        person.headline,
        person.location,
        ...person.teach,
        ...person.learn,
      ]
        .join(' ')
        .toLowerCase()
      return haystack.includes(q)
    })
    .sort((a, b) => {
      if (sort === 'match' && hasSkills && b.match.percent !== a.match.percent) {
        return b.match.percent - a.match.percent
      }
      return a.person.fullName.localeCompare(b.person.fullName)
    })

  const resetFilters = () => {
    setQuery('')
    setCategory('All')
    setMutualOnly(false)
  }

  return (
    <div className="relative overflow-hidden font-sans text-slate-900">
      <div className="pointer-events-none absolute -right-40 -top-20 h-[460px] w-[640px] rounded-full bg-violet-200/60 blur-3xl" />
      <div className="pointer-events-none absolute -left-32 top-[520px] h-72 w-96 rounded-full bg-emerald-100/70 blur-3xl" />

      {toast && (
        <div className="fixed left-1/2 top-24 z-[60] -translate-x-1/2 rounded-full bg-emerald-600 px-6 py-3 font-semibold text-white shadow-xl">
          {toast}
        </div>
      )}

      {target && (
        <RequestModal
          person={target}
          me={me}
          onClose={() => setTarget(null)}
          onSubmit={handleSend}
        />
      )}

      <main className="relative z-10 mx-auto max-w-7xl px-6 py-10">
        <h1 className="text-4xl font-extrabold tracking-tight text-[#14104a] md:text-5xl">
          Discover people
        </h1>
        <p className="mt-2 text-lg text-slate-500">
          Find someone who teaches what you want to learn.
        </p>

        {!loading && !hasSkills && (
          <div className="mt-6 flex flex-col gap-3 rounded-2xl border border-indigo-100 bg-violet-50 p-5 md:flex-row md:items-center md:justify-between">
            <p className="text-[#14104a]">
              <b>Add your skills to see match percentages.</b>{' '}
              <span className="text-slate-500">
                Tell us what you can teach and what you want to learn.
              </span>
            </p>
            <Link
              to="/profile"
              className="rounded-xl bg-indigo-600 px-5 py-2.5 text-center font-semibold text-white transition hover:bg-indigo-700"
            >
              Update my profile
            </Link>
          </div>
        )}

        {/* Search + filters */}
        <section className="mt-8 rounded-2xl border border-slate-200 bg-white/80 p-5">
          <div className="flex flex-col gap-4 md:flex-row">
            <label className="relative flex-1">
              <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2">
                <SearchIcon />
              </span>
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search by name, @username, skill, or city..."
                className="w-full rounded-xl border border-slate-200 bg-white py-3 pl-12 pr-4 outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
              />
            </label>

            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as 'match' | 'name')}
              className="rounded-xl border border-slate-200 bg-white px-4 py-3 font-medium text-slate-700 outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
            >
              <option value="match">Sort: Best match</option>
              <option value="name">Sort: Name A-Z</option>
            </select>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            {categories.map((c) => (
              <button
                key={c.name}
                onClick={() => setCategory(c.name)}
                className={`rounded-full border-2 px-4 py-1.5 text-sm font-semibold transition ${
                  category === c.name
                    ? 'border-indigo-600 bg-indigo-600 text-white'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-indigo-300'
                }`}
              >
                {c.name}
              </button>
            ))}

            {hasSkills && (
              <>
                <span className="mx-2 hidden h-6 w-px bg-slate-200 md:block" />
                <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-slate-600">
                  <input
                    type="checkbox"
                    checked={mutualOnly}
                    onChange={(e) => setMutualOnly(e.target.checked)}
                    className="h-4 w-4 accent-indigo-600"
                  />
                  Mutual swaps only
                </label>
              </>
            )}
          </div>
        </section>

        {/* States: loading, error, empty, results */}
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
        ) : people.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-white/70 p-12 text-center">
            <p className="text-5xl">🌱</p>
            <h2 className="mt-4 text-xl font-bold text-[#14104a]">No other members yet</h2>
            <p className="mt-2 text-slate-500">
              You are among the first here. Complete your profile and invite friends to join SkillSwap.
            </p>
            <Link
              to="/profile"
              className="mt-5 inline-block rounded-xl bg-indigo-600 px-6 py-3 font-semibold text-white transition hover:bg-indigo-700"
            >
              Go to my profile
            </Link>
          </div>
        ) : (
          <>
            <p className="mt-6 text-sm font-medium text-slate-500">
              {results.length} {results.length === 1 ? 'person' : 'people'} found
            </p>

            {results.length === 0 ? (
              <div className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-white/70 p-12 text-center">
                <p className="text-5xl">🔍</p>
                <h2 className="mt-4 text-xl font-bold text-[#14104a]">No one matches these filters</h2>
                <p className="mt-2 text-slate-500">Try a different search or clear the filters.</p>
                <button
                  onClick={resetFilters}
                  className="mt-5 rounded-xl bg-indigo-600 px-6 py-3 font-semibold text-white transition hover:bg-indigo-700"
                >
                  Clear filters
                </button>
              </div>
            ) : (
              <div className="mt-4 grid gap-6 md:grid-cols-2 xl:grid-cols-3">
                {results.map(({ person, match }) => {
                  const isRequested = openIds.includes(person.userId)
                  const name = person.fullName || 'SkillSwap member'

                  return (
                    <article
                      key={person.userId}
                      className="flex flex-col rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:-translate-y-1 hover:shadow-xl hover:shadow-indigo-100"
                    >
                      <div className="flex items-start gap-4">
                        <Link to={`/people/${person.userId}`} aria-label={`View ${name}'s profile`}>
                          <Avatar name={name} src={person.imageUrl} />
                        </Link>

                        <div className="min-w-0 flex-1">
                          <h2 className="truncate text-lg font-bold text-[#14104a]">
                        <Link to={`/people/${person.userId}`} className="hover:text-indigo-600 hover:underline">
                        {name}
                        </Link>
                          </h2>
                          {person.username && (
                            <p className="truncate text-sm font-medium text-indigo-600">@{person.username}</p>
                          )}
                          <p className="line-clamp-2 text-sm text-slate-500">{person.headline}</p>
                        </div>

                        {hasSkills && (
                          <span
                            className={`shrink-0 rounded-full px-3 py-1 text-sm font-bold ${
                              match.percent >= 80
                                ? 'bg-emerald-100 text-emerald-700'
                                : match.percent > 0
                                  ? 'bg-violet-100 text-indigo-700'
                                  : 'bg-slate-100 text-slate-400'
                            }`}
                          >
                            {match.percent}%
                          </span>
                        )}
                      </div>

                      <div className="mt-4 flex flex-wrap gap-2 text-xs font-medium">
                        {person.location && (
                          <span className="rounded-full bg-slate-100 px-3 py-1 text-slate-600">
                            📍 {person.location}
                          </span>
                        )}
                        {modeLabel[person.mode] && (
                          <span className="rounded-full bg-slate-100 px-3 py-1 text-slate-600">
                            {modeLabel[person.mode]}
                          </span>
                        )}
                      </div>

                      <div className="mt-5">
                        <p className="text-xs font-bold uppercase tracking-wide text-slate-400">🎓 Can teach</p>
                        <div className="mt-2 flex flex-wrap gap-2">
                          {person.teach.length === 0 && (
                            <span className="text-sm text-slate-400">Nothing listed yet</span>
                          )}
                          {person.teach.map((s) => {
                            const hit = match.learnable.includes(norm(s))
                            return (
                              <span
                                key={s}
                                className={`rounded-full px-3 py-1 text-sm font-medium ${
                                  hit
                                    ? 'bg-emerald-100 text-emerald-700 ring-1 ring-emerald-300'
                                    : 'bg-sky-50 text-sky-700'
                                }`}
                              >
                                {hit && '✓ '}
                                {s}
                              </span>
                            )
                          })}
                        </div>
                      </div>

                      <div className="mt-4">
                        <p className="text-xs font-bold uppercase tracking-wide text-slate-400">🎯 Wants to learn</p>
                        <div className="mt-2 flex flex-wrap gap-2">
                          {person.learn.length === 0 && (
                            <span className="text-sm text-slate-400">Nothing listed yet</span>
                          )}
                          {person.learn.map((s) => {
                            const hit = match.teachable.includes(norm(s))
                            return (
                              <span
                                key={s}
                                className={`rounded-full px-3 py-1 text-sm font-medium ${
                                  hit
                                    ? 'bg-emerald-100 text-emerald-700 ring-1 ring-emerald-300'
                                    : 'bg-pink-50 text-pink-700'
                                }`}
                              >
                                {hit && '✓ '}
                                {s}
                              </span>
                            )
                          })}
                        </div>
                      </div>

                      <div className="mt-6 flex-1" />
                      {hasSkills && match.mutual && (
                        <p className="mb-3 text-sm font-semibold text-emerald-600">
                          🤝 Perfect swap: you can help each other
                        </p>
                      )}

                      {isRequested ? (
                        <Link
                          to="/requests"
                          className="block w-full rounded-xl border-2 border-emerald-200 bg-emerald-50 px-5 py-3 text-center font-semibold text-emerald-700 transition hover:bg-emerald-100"
                        >
                          ✓ Request sent · View
                        </Link>
                      ) : (
                        <button
                          onClick={() => setTarget(person)}
                          className="w-full rounded-xl bg-indigo-600 px-5 py-3 font-semibold text-white shadow-lg shadow-indigo-300/40 transition hover:bg-indigo-700"
                        >
                          Request swap
                        </button>
                      )}
                    </article>
                  )
                })}
              </div>
            )}
          </>
        )}
      </main>
    </div>
  )
}

export default DiscoverPeople