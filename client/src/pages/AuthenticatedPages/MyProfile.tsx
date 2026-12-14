import { useEffect, useState } from 'react'
import type { FormEvent, KeyboardEvent } from 'react'
import { Link } from 'react-router-dom'
import { useUser } from '@clerk/react'
import { useSupabase } from '../../hooks/useSupabase'
import { loadProfile, saveProfile } from '../../lib/profiles'
import { loadFriends } from '../../lib/requests'
import type { Friend } from '../../lib/requests'

type ClerkUser = NonNullable<ReturnType<typeof useUser>['user']>

interface ProfileData {
  username: string
  headline: string
  location: string
  bio: string
  mode: 'online' | 'in-person' | 'both' | ''
  availability: string[]
  teach: string[]
  learn: string[]
  website: string
}

const emptyProfile: ProfileData = {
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

const modeOptions = [
  { value: 'online', label: 'Online', emoji: '💻' },
  { value: 'in-person', label: 'In person', emoji: '🤝' },
  { value: 'both', label: 'Online & in person', emoji: '🌐' },
] as const

const availabilityOptions = ['Weekday mornings', 'Weekday evenings', 'Weekends', 'Flexible']

const suggestions = [
  'React', 'Python', 'JavaScript', 'UI/UX Design', 'Figma', 'Photoshop',
  'Spanish', 'English', 'Japanese', 'Marketing', 'Business Strategy', 'Public Speaking',
]

const inputClass =
  'mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-slate-900 outline-none transition ' +
  'placeholder:text-slate-400 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100'

/* ---------- helpers ---------- */
function getChecks(p: ProfileData, user: ClerkUser) {
  return [
    { label: 'Profile photo', done: user.hasImage },
    { label: 'Username', done: /^[a-z0-9_]{3,20}$/.test(p.username) },
    { label: 'Headline', done: p.headline.trim().length >= 3 },
    { label: 'Location', done: p.location.trim().length >= 2 },
    { label: 'Short bio (30+ characters)', done: p.bio.trim().length >= 30 },
    { label: 'Exchange mode', done: p.mode !== '' },
    { label: 'Availability', done: p.availability.length > 0 },
    { label: 'Skills you can teach', done: p.teach.length > 0 },
    { label: 'Skills you want to learn', done: p.learn.length > 0 },
  ]
}

function getPercent(p: ProfileData, user: ClerkUser) {
  const checks = getChecks(p, user)
  return Math.round((checks.filter((c) => c.done).length / checks.length) * 100)
}

const PencilIcon = () => (
  <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 20h9M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z" />
  </svg>
)

/* ---------- tag input ---------- */
function TagInput({
  tags,
  onChange,
  placeholder,
  chipClass,
}: {
  tags: string[]
  onChange: (tags: string[]) => void
  placeholder: string
  chipClass: string
}) {
  const [value, setValue] = useState('')

  const add = (raw: string) => {
    const tag = raw.replace(/,/g, '').trim()
    if (!tag || tag.length > 30 || tags.length >= 10) return
    if (tags.some((t) => t.toLowerCase() === tag.toLowerCase())) return
    onChange([...tags, tag])
    setValue('')
  }

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault()
      add(value)
    } else if (e.key === 'Backspace' && !value && tags.length) {
      onChange(tags.slice(0, -1))
    }
  }

  const available = suggestions
    .filter((s) => !tags.some((t) => t.toLowerCase() === s.toLowerCase()))
    .slice(0, 6)

  return (
    <div>
      <div className="mt-2 flex flex-wrap gap-2 rounded-xl border border-slate-200 bg-white p-3 focus-within:border-indigo-500 focus-within:ring-4 focus-within:ring-indigo-100">
        {tags.map((t) => (
          <span key={t} className={`flex items-center gap-1 rounded-full px-3 py-1 text-sm font-medium ${chipClass}`}>
            {t}
            <button
              type="button"
              onClick={() => onChange(tags.filter((x) => x !== t))}
              className="ml-1 text-base leading-none opacity-60 hover:opacity-100"
              aria-label={`Remove ${t}`}
            >
              ×
            </button>
          </span>
        ))}
        <input
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder={tags.length ? '' : placeholder}
          className="min-w-[140px] flex-1 bg-transparent px-1 py-1 outline-none placeholder:text-slate-400"
        />
      </div>
      <p className="mt-2 text-xs text-slate-500">Press Enter to add. Up to 10 skills ({tags.length}/10).</p>
      {available.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-2">
          {available.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => add(s)}
              className="rounded-full border border-dashed border-slate-300 px-3 py-1 text-xs font-medium text-slate-500 transition hover:border-indigo-400 hover:text-indigo-600"
            >
              + {s}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

/* ---------- VIEW MODE ---------- */
function ProfileView({
  user,
  p,
  onEdit,
}: {
  user: ClerkUser
  p: ProfileData
  onEdit: () => void
}) {
  const checks = getChecks(p, user)
  const percent = getPercent(p, user)
  const missing = checks.filter((c) => !c.done)
  const mode = modeOptions.find((m) => m.value === p.mode)

  return (
    <>
      {/* Header card: photo + name */}
      <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xl shadow-indigo-100/60 md:p-10">
        <div className="flex flex-col items-center gap-6 text-center md:flex-row md:text-left">
          <img
            src={user.imageUrl}
            alt="Profile"
            className="h-32 w-32 shrink-0 rounded-full border-4 border-violet-100 object-cover shadow-lg md:h-40 md:w-40"
          />

          <div className="min-w-0 flex-1">
            <h1 className="text-3xl font-extrabold tracking-tight text-[#14104a] md:text-5xl">
              {user.fullName ?? 'Your name'}
            </h1>
            {p.username && (
              <p className="mt-1 text-lg font-semibold text-indigo-600">@{p.username}</p>
            )}
            <p className="mt-2 text-lg text-slate-500">
              {p.headline || 'Add a headline to introduce yourself'}
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-sm md:justify-start">
              {p.location && (
                <span className="rounded-full bg-slate-100 px-3 py-1 font-medium text-slate-600">
                  📍 {p.location}
                </span>
              )}
              {mode && (
                <span className="rounded-full bg-violet-100 px-3 py-1 font-medium text-indigo-700">
                  {mode.emoji} {mode.label}
                </span>
              )}
              <span className="rounded-full bg-emerald-100 px-3 py-1 font-medium text-emerald-700">
                {p.teach.length + p.learn.length} skills
              </span>
            </div>
          </div>

          <button
            onClick={onEdit}
            className="flex shrink-0 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-6 py-3 font-semibold text-white shadow-lg shadow-indigo-300/50 transition hover:bg-indigo-700"
          >
            <PencilIcon /> Edit profile
          </button>
        </div>
      </section>

      {/* Complete-your-profile banner */}
      {percent < 100 && (
        <section className="mt-6 flex flex-col gap-4 rounded-2xl border border-indigo-100 bg-violet-50 p-5 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="font-bold text-[#14104a]">Your profile is {percent}% complete</p>
            <p className="text-sm text-slate-500">
              Still missing: {missing.map((m) => m.label.toLowerCase()).join(', ')}.
            </p>
          </div>
          <button
            onClick={onEdit}
            className="rounded-xl border-2 border-indigo-200 bg-white px-5 py-2.5 font-semibold text-indigo-700 transition hover:border-indigo-400"
          >
            Complete profile
          </button>
        </section>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-5">
        {/* Left column: Intro */}
        <div className="space-y-6 lg:col-span-2">
          <section className="rounded-2xl border border-slate-200 bg-white p-6">
            <h2 className="text-xl font-bold text-[#14104a]">Intro</h2>

            {p.bio ? (
              <p className="mt-4 whitespace-pre-line leading-relaxed text-slate-600">{p.bio}</p>
            ) : (
              <p className="mt-4 text-slate-400">No bio yet. Tell others about yourself.</p>
            )}

            <ul className="mt-6 space-y-4 text-[15px]">
              <li className="flex items-start gap-3">
                <span className="text-xl">✉️</span>
                <span className="break-all text-slate-600">{user.primaryEmailAddress?.emailAddress}</span>
              </li>
              {p.location && (
                <li className="flex items-start gap-3">
                  <span className="text-xl">📍</span>
                  <span className="text-slate-600">Lives in <b>{p.location}</b></span>
                </li>
              )}
              {mode && (
                <li className="flex items-start gap-3">
                  <span className="text-xl">{mode.emoji}</span>
                  <span className="text-slate-600">Swaps skills: <b>{mode.label}</b></span>
                </li>
              )}
              {p.availability.length > 0 && (
                <li className="flex items-start gap-3">
                  <span className="text-xl">🕒</span>
                  <span className="text-slate-600">Available: <b>{p.availability.join(', ')}</b></span>
                </li>
              )}
              {p.website && (
                <li className="flex items-start gap-3">
                  <span className="text-xl">🔗</span>
                  <a
                    href={p.website}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="break-all font-medium text-indigo-600 hover:underline"
                  >
                    {p.website.replace(/^https?:\/\//, '')}
                  </a>
                </li>
              )}
            </ul>
          </section>

          {/* Completeness */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6">
            <div className="flex items-end justify-between">
              <h2 className="text-xl font-bold text-[#14104a]">Profile strength</h2>
              <span className="text-2xl font-extrabold text-indigo-600">{percent}%</span>
            </div>
            <div className="mt-3 h-3 overflow-hidden rounded-full bg-violet-100">
              <div
                className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-purple-500 transition-all duration-500"
                style={{ width: `${percent}%` }}
              />
            </div>
            {percent === 100 ? (
              <p className="mt-4 rounded-xl bg-emerald-50 p-3 text-center text-sm font-semibold text-emerald-700">
                🎉 Your profile is 100% complete!
              </p>
            ) : (
              <ul className="mt-4 space-y-2 text-sm">
                {checks.map((c) => (
                  <li key={c.label} className="flex items-center gap-2">
                    <span
                      className={`flex h-5 w-5 items-center justify-center rounded-full text-xs font-bold ${
                        c.done ? 'bg-emerald-500 text-white' : 'bg-slate-200 text-slate-400'
                      }`}
                    >
                      {c.done ? '✓' : ''}
                    </span>
                    <span className={c.done ? 'text-slate-700' : 'text-slate-400'}>{c.label}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        {/* Right column: Skills */}
        <div className="space-y-6 lg:col-span-3">
          <section className="rounded-2xl border border-slate-200 bg-white p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold text-[#14104a]">🎓 I can teach</h2>
              <span className="rounded-full bg-sky-100 px-3 py-1 text-sm font-bold text-sky-700">
                {p.teach.length}
              </span>
            </div>
            {p.teach.length ? (
              <div className="mt-5 flex flex-wrap gap-3">
                {p.teach.map((s) => (
                  <span key={s} className="rounded-2xl bg-sky-50 px-5 py-3 font-semibold text-sky-700 ring-1 ring-sky-100">
                    {s}
                  </span>
                ))}
              </div>
            ) : (
              <button onClick={onEdit} className="mt-5 font-semibold text-indigo-600 hover:underline">
                + Add skills you can teach
              </button>
            )}
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold text-[#14104a]">🎯 I want to learn</h2>
              <span className="rounded-full bg-pink-100 px-3 py-1 text-sm font-bold text-pink-700">
                {p.learn.length}
              </span>
            </div>
            {p.learn.length ? (
              <div className="mt-5 flex flex-wrap gap-3">
                {p.learn.map((s) => (
                  <span key={s} className="rounded-2xl bg-pink-50 px-5 py-3 font-semibold text-pink-700 ring-1 ring-pink-100">
                    {s}
                  </span>
                ))}
              </div>
            ) : (
              <button onClick={onEdit} className="mt-5 font-semibold text-indigo-600 hover:underline">
                + Add skills you want to learn
              </button>
            )}
          </section>
        </div>
      </div>
    </>
  )
}

/* ---------- EDIT MODE ---------- */
function ProfileEditor({
  user,
  initial,
  onSave,
  onCancel,
}: {
  user: ClerkUser
  initial: ProfileData
  onSave: (p: ProfileData) => Promise<void>
  onCancel: () => void
}) {
  const [p, setP] = useState<ProfileData>(initial)
  const [status, setStatus] = useState<'idle' | 'saving' | 'error'>('idle')
  const [errorText, setErrorText] = useState('')

  const set = <K extends keyof ProfileData>(key: K, value: ProfileData[K]) => {
    setP((prev) => ({ ...prev, [key]: value }))
    setStatus('idle')
  }

  const toggleAvailability = (option: string) => {
    set(
      'availability',
      p.availability.includes(option)
        ? p.availability.filter((a) => a !== option)
        : [...p.availability, option],
    )
  }

  const percent = getPercent(p, user)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (p.username && !/^[a-z0-9_]{3,20}$/.test(p.username)) {
      setErrorText('Username must be 3-20 characters: lowercase letters, numbers, or underscore.')
      setStatus('error')
      return
    }
    setStatus('saving')
    setErrorText('')
    try {
      await onSave(p)
    } catch (err) {
      console.error(err)
      setErrorText(err instanceof Error ? err.message : '')
      setStatus('error')
    }
  }

  return (
    <form onSubmit={submit} className="mx-auto max-w-3xl space-y-6">
      {/* Header: photo + name */}
      <section className="flex items-center gap-5 rounded-3xl border border-slate-200 bg-white p-6 shadow-xl shadow-indigo-100/60">
        <img
          src={user.imageUrl}
          alt="Profile"
          className="h-20 w-20 shrink-0 rounded-full border-4 border-violet-100 object-cover shadow"
        />
        <div>
          <p className="text-2xl font-extrabold tracking-tight text-[#14104a]">
            {user.fullName ?? 'Your name'}
          </p>
          <p className="text-xs text-slate-400">
            Change your name or photo from the profile menu → Manage account.
          </p>
        </div>
      </section>

      {/* Live strength */}
      <div className="rounded-2xl border border-slate-200 bg-white px-6 py-4">
        <div className="flex items-center justify-between text-sm">
          <span className="font-semibold text-[#14104a]">Profile strength</span>
          <span className="font-extrabold text-indigo-600">{percent}%</span>
        </div>
        <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-violet-100">
          <div
            className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-purple-500 transition-all duration-500"
            style={{ width: `${percent}%` }}
          />
        </div>
      </div>

      {/* About */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <h2 className="text-xl font-bold text-[#14104a]">About you</h2>

        <label className="mt-5 block text-sm font-semibold text-slate-700">
          Username
          <div className="relative">
            <span className="pointer-events-none absolute left-4 top-1/2 mt-1 -translate-y-1/2 font-semibold text-slate-400">
              @
            </span>
            <input
              value={p.username}
              maxLength={20}
              onChange={(e) =>
                set('username', e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))
              }
              placeholder="your_username"
              className={`${inputClass} pl-9`}
            />
          </div>
          <span className="mt-1 block text-xs font-normal text-slate-400">
            3-20 characters: lowercase letters, numbers, underscore. People can find you by this.
          </span>
        </label>

        <div className="mt-5 grid gap-5 md:grid-cols-2">
          <label className="block text-sm font-semibold text-slate-700">
            Headline
            <input
              value={p.headline}
              maxLength={60}
              onChange={(e) => set('headline', e.target.value)}
              placeholder="e.g. CSIT student and React developer"
              className={inputClass}
            />
          </label>
          <label className="block text-sm font-semibold text-slate-700">
            Location
            <input
              value={p.location}
              maxLength={60}
              onChange={(e) => set('location', e.target.value)}
              placeholder="e.g. Kathmandu, Nepal"
              className={inputClass}
            />
          </label>
        </div>

        <label className="mt-5 block text-sm font-semibold text-slate-700">
          Short bio
          <textarea
            value={p.bio}
            maxLength={300}
            rows={4}
            onChange={(e) => set('bio', e.target.value)}
            placeholder="Tell others who you are and what you enjoy learning or teaching..."
            className={inputClass}
          />
          <span className="mt-1 block text-right text-xs font-normal text-slate-400">{p.bio.length}/300</span>
        </label>

        <label className="mt-2 block text-sm font-semibold text-slate-700">
          Website or portfolio (optional)
          <input
            type="url"
            value={p.website}
            onChange={(e) => set('website', e.target.value)}
            placeholder="https://yourportfolio.com"
            className={inputClass}
          />
        </label>
      </section>

      {/* Skills */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <h2 className="text-xl font-bold text-[#14104a]">Your skills</h2>
        <div className="mt-5">
          <p className="text-sm font-semibold text-slate-700">🎓 I can teach</p>
          <TagInput
            tags={p.teach}
            onChange={(t) => set('teach', t)}
            placeholder="Type a skill, e.g. React"
            chipClass="bg-sky-100 text-sky-700"
          />
        </div>
        <div className="mt-6">
          <p className="text-sm font-semibold text-slate-700">🎯 I want to learn</p>
          <TagInput
            tags={p.learn}
            onChange={(t) => set('learn', t)}
            placeholder="Type a skill, e.g. UI/UX Design"
            chipClass="bg-pink-100 text-pink-700"
          />
        </div>
      </section>

      {/* Preferences */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <h2 className="text-xl font-bold text-[#14104a]">Exchange preferences</h2>

        <p className="mt-5 text-sm font-semibold text-slate-700">How do you want to swap?</p>
        <div className="mt-2 grid grid-cols-3 gap-3">
          {modeOptions.map((m) => (
            <button
              key={m.value}
              type="button"
              onClick={() => set('mode', m.value)}
              className={`rounded-xl border-2 px-3 py-4 text-center text-sm font-semibold transition ${
                p.mode === m.value
                  ? 'border-indigo-600 bg-violet-50 text-indigo-700'
                  : 'border-slate-200 bg-white text-slate-600 hover:border-indigo-300'
              }`}
            >
              <span className="block text-2xl">{m.emoji}</span>
              {m.label}
            </button>
          ))}
        </div>

        <p className="mt-6 text-sm font-semibold text-slate-700">When are you available?</p>
        <div className="mt-2 flex flex-wrap gap-3">
          {availabilityOptions.map((a) => {
            const active = p.availability.includes(a)
            return (
              <button
                key={a}
                type="button"
                onClick={() => toggleAvailability(a)}
                className={`rounded-full border-2 px-4 py-2 text-sm font-semibold transition ${
                  active
                    ? 'border-indigo-600 bg-indigo-600 text-white'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-indigo-300'
                }`}
              >
                {a}
              </button>
            )
          })}
        </div>
      </section>

      {/* Actions */}
      <div className="sticky bottom-4 z-20 flex flex-wrap items-center justify-end gap-3 rounded-2xl border border-slate-200 bg-white/95 p-4 shadow-xl backdrop-blur">
        {status === 'error' && (
          <p className="mr-auto text-sm font-semibold text-red-600">
            {errorText || 'Could not save. Check your connection and try again.'}
          </p>
        )}
        <button
          type="button"
          onClick={onCancel}
          disabled={status === 'saving'}
          className="rounded-xl border-2 border-slate-200 px-6 py-3 font-semibold text-slate-600 transition hover:border-slate-300 disabled:opacity-60"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={status === 'saving'}
          className="rounded-xl bg-indigo-600 px-8 py-3 font-semibold text-white shadow-lg shadow-indigo-300/50 transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {status === 'saving' ? 'Saving...' : 'Save'}
        </button>
      </div>
    </form>
  )
}

/* ---------- Friends ---------- */
function FriendsCard() {
  const { user } = useUser()
  const supabase = useSupabase()
  const [friends, setFriends] = useState<Friend[] | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    if (!supabase || !user) return
    let cancelled = false

    loadFriends(supabase, user.id)
      .then((list) => {
        if (!cancelled) setFriends(list)
      })
      .catch((err) => {
        console.error(err)
        if (!cancelled) setFailed(true)
      })

    return () => {
      cancelled = true
    }
  }, [supabase, user])

  return (
    <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold text-[#14104a]">👥 Friends</h2>
        <span className="rounded-full bg-violet-100 px-3 py-1 text-sm font-bold text-indigo-700">
          {friends?.length ?? 0}
        </span>
      </div>

      {failed ? (
        <p className="mt-4 text-red-600">Could not load your friends.</p>
      ) : friends === null ? (
        <div className="mt-6 flex justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-indigo-200 border-t-indigo-600" />
        </div>
      ) : friends.length === 0 ? (
        <div className="mt-4 rounded-xl border border-dashed border-slate-300 p-6 text-center">
          <p className="text-slate-500">
            No friends yet. When someone accepts your swap request (or you accept theirs), they appear here.
          </p>
          <Link
            to="/discover"
            className="mt-3 inline-block font-semibold text-indigo-600 hover:underline"
          >
            Find people to swap with →
          </Link>
        </div>
      ) : (
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          {friends.map((f) => {
  const name = f.fullName || 'SkillSwap member'
  return (
    <div
      key={f.userId}
      className="flex items-center gap-4 rounded-xl border border-slate-200 p-4 transition hover:border-indigo-200 hover:bg-violet-50/50"
    >
      <Link to={`/people/${f.userId}`} className="flex min-w-0 flex-1 items-center gap-4">
        {f.imageUrl ? (
          <img src={f.imageUrl} alt={name} className="h-14 w-14 shrink-0 rounded-full object-cover" />
        ) : (
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-violet-100 text-xl font-bold text-indigo-700">
            {name.charAt(0).toUpperCase()}
          </div>
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate font-bold text-[#14104a]">{name}</p>
          {f.username && (
            <p className="truncate text-sm font-medium text-indigo-600">@{f.username}</p>
          )}
          <p className="truncate text-xs text-slate-500">
            {f.theyTeach} ⇄ {f.youTeach}
          </p>
        </div>
      </Link>
      <Link
        to={`/chat/${f.userId}`}
        className="shrink-0 rounded-lg bg-indigo-600 px-3 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700"
      >
        💬 Message
      </Link>
    </div>
  )
})}
        </div>
      )}
    </section>
  )
}

/* ---------- Page ---------- */
function ProfilePage({ user, initial }: { user: ClerkUser; initial: ProfileData }) {
  const supabase = useSupabase()
  const [profile, setProfile] = useState<ProfileData>(initial)
  const [editing, setEditing] = useState(false)
  const [toast, setToast] = useState(false)

  const handleSave = async (next: ProfileData) => {
    if (!supabase) throw new Error('Still connecting. Try again in a moment.')

    await saveProfile(
      supabase,
      { id: user.id, fullName: user.fullName, imageUrl: user.imageUrl },
      next,
    )

    setProfile(next)
    setEditing(false)
    setToast(true)
    window.scrollTo({ top: 0, behavior: 'smooth' })
    setTimeout(() => setToast(false), 3000)
  }

  return (
    <div className="relative overflow-hidden font-sans text-slate-900">
      <div className="pointer-events-none absolute -right-40 -top-20 h-[460px] w-[640px] rounded-full bg-violet-200/60 blur-3xl" />
      <div className="pointer-events-none absolute -left-32 top-[520px] h-72 w-96 rounded-full bg-emerald-100/70 blur-3xl" />

      {toast && (
        <div className="fixed left-1/2 top-24 z-50 -translate-x-1/2 rounded-full bg-emerald-600 px-6 py-3 font-semibold text-white shadow-xl">
          ✓ Profile updated
        </div>
      )}

      <main className="relative z-10 mx-auto max-w-5xl px-6 py-10">
        {editing ? (
          <ProfileEditor
            user={user}
            initial={profile}
            onSave={handleSave}
            onCancel={() => setEditing(false)}
          />
        ) : (
          <>
            <ProfileView
              user={user}
              p={profile}
              onEdit={() => {
                setEditing(true)
                window.scrollTo({ top: 0 })
              }}
            />
            <FriendsCard />
          </>
        )}
      </main>
    </div>
  )
}

function Spinner() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <div className="h-10 w-10 animate-spin rounded-full border-4 border-indigo-200 border-t-indigo-600" />
    </div>
  )
}

function MyProfile() {
  const { isLoaded, user } = useUser()
  const supabase = useSupabase()
  const [initial, setInitial] = useState<ProfileData | null>(null)
  const [loadError, setLoadError] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!supabase || !user) return
    let cancelled = false

    loadProfile(supabase, user.id)
      .then((row) => {
        if (cancelled) return
        // If nothing is in the database yet, fall back to what was saved
        // earlier in Clerk, so existing profiles are not lost.
        const legacy = (user.unsafeMetadata?.profile ?? {}) as Partial<ProfileData>
        setInitial({ ...emptyProfile, ...(row ?? legacy) } as ProfileData)
      })
      .catch((err) => {
        console.error(err)
        if (!cancelled) setLoadError(true)
      })

    return () => {
      cancelled = true
    }
  }, [supabase, user, attempt])

  if (loadError) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 px-6 text-center">
        <p className="text-lg font-semibold text-[#14104a]">Could not load your profile.</p>
        <p className="text-slate-500">Open /debug to see which connection is failing.</p>
        <button
          onClick={() => {
            setLoadError(false)
            setAttempt((n) => n + 1)
          }}
          className="rounded-xl bg-indigo-600 px-6 py-3 font-semibold text-white hover:bg-indigo-700"
        >
          Try again
        </button>
      </div>
    )
  }

  if (!isLoaded || !user || !initial) return <Spinner />

  return <ProfilePage user={user} initial={initial} />
}

export default MyProfile