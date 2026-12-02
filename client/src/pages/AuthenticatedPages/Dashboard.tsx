import { Link } from 'react-router-dom'
import { UserButton, useUser } from '@clerk/react'

const stats = [
  { label: 'Active matches', value: '3', emoji: '🤝', bg: 'bg-violet-100' },
  { label: 'Skills you teach', value: '2', emoji: '🎓', bg: 'bg-sky-100' },
  { label: 'Skills you want', value: '4', emoji: '🎯', bg: 'bg-pink-100' },
  { label: 'Sessions done', value: '7', emoji: '✅', bg: 'bg-emerald-100' },
]

const matches = [
  {
    name: 'Maya Thapa',
    image: 'https://i.pravatar.cc/100?img=47',
    teach: 'UI/UX Design',
    learn: 'React',
    match: 92,
  },
  {
    name: 'Sanjay Rai',
    image: 'https://i.pravatar.cc/100?img=12',
    teach: 'Python',
    learn: 'Figma',
    match: 85,
  },
  {
    name: 'Priya Gurung',
    image: 'https://i.pravatar.cc/100?img=5',
    teach: 'Spanish',
    learn: 'JavaScript',
    match: 78,
  },
]

const teachSkills = ['React', 'JavaScript']
const learnSkills = ['UI/UX Design', 'Figma', 'Photoshop', 'Spanish']

const navLink =
  'relative hidden py-1 font-medium text-[#14104a] transition-colors hover:text-indigo-600 sm:block ' +
  'after:absolute after:bottom-0 after:left-0 after:h-0.5 after:w-full ' +
  'after:origin-left after:scale-x-0 after:rounded-full after:bg-indigo-600 ' +
  'after:transition-transform after:duration-300 hover:after:scale-x-100'

function Dashboard() {
  const { isLoaded, user } = useUser()

  if (!isLoaded) return null

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#fdfbff] font-sans text-slate-900">
      {/* Background blobs */}
      <div className="pointer-events-none absolute -right-40 -top-20 h-[460px] w-[640px] rounded-full bg-violet-200/60 blur-3xl" />
      <div className="pointer-events-none absolute -left-32 top-[520px] h-72 w-96 rounded-full bg-emerald-100/70 blur-3xl" />

      {/* Top bar */}
      <header className="relative z-10 border-b border-slate-100 bg-white/60 backdrop-blur">
        <nav className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
          <Link to="/" className="text-3xl font-extrabold tracking-tight text-[#14104a]">
            Skill<span className="text-indigo-600">Swap</span>
          </Link>

          <div className="flex items-center gap-7">
            <Link to="/dashboard" className={navLink}>Dashboard</Link>
            <Link to="/discover" className={navLink}>Discover</Link>
            <Link to="/requests" className={navLink}>Requests</Link>
            <Link to="/profile" className={navLink}>My profile</Link>
            <UserButton />
          </div>
        </nav>
      </header>

      <main className="relative z-10 mx-auto max-w-7xl px-6 py-10">
        {/* Welcome banner */}
        <section className="flex flex-col items-start justify-between gap-6 rounded-3xl bg-gradient-to-r from-indigo-600 to-purple-600 p-8 text-white shadow-2xl shadow-indigo-300/50 md:flex-row md:items-center">
          <div className="flex items-center gap-5">
            <img
              src={user?.imageUrl}
              alt="Your profile"
              className="h-20 w-20 rounded-full border-4 border-white/70 object-cover"
            />
            <div>
              <p className="text-indigo-100">Welcome back 👋</p>
              <h1 className="text-3xl font-extrabold tracking-tight md:text-4xl">
                {user?.firstName ?? 'Learner'}
              </h1>
              <p className="text-sm text-indigo-100">
                {user?.primaryEmailAddress?.emailAddress}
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

        {/* Stats */}
        <section className="mt-8 grid grid-cols-2 gap-5 md:grid-cols-4">
          {stats.map((s) => (
            <div
              key={s.label}
              className="rounded-2xl border border-slate-200 bg-white/80 p-5 shadow-sm"
            >
              <div className={`flex h-12 w-12 items-center justify-center rounded-xl text-2xl ${s.bg}`}>
                {s.emoji}
              </div>
              <p className="mt-4 text-3xl font-extrabold text-[#14104a]">{s.value}</p>
              <p className="text-sm text-slate-500">{s.label}</p>
            </div>
          ))}
        </section>

        <div className="mt-8 grid gap-8 lg:grid-cols-3">
          {/* Matches */}
          <section className="rounded-2xl border border-slate-200 bg-white/80 p-6 lg:col-span-2">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold text-[#14104a]">Your top matches</h2>
              <Link to="/discover" className="text-sm font-semibold text-indigo-600 hover:underline">
                See all
              </Link>
            </div>

            <ul className="mt-5 divide-y divide-slate-100">
              {matches.map((m) => (
                <li key={m.name} className="flex flex-wrap items-center gap-4 py-4">
                  <img src={m.image} alt={m.name} className="h-14 w-14 rounded-full object-cover" />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-[#14104a]">{m.name}</p>
                    <p className="text-sm text-slate-500">
                      Teaches {m.teach} · Wants {m.learn}
                    </p>
                  </div>
                  <span className="rounded-full bg-violet-100 px-3 py-1 text-sm font-bold text-indigo-700">
                    {m.match}% match
                  </span>
                  <Link
                    to="/requests"
                    className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700"
                  >
                    Request swap
                  </Link>
                </li>
              ))}
            </ul>
          </section>

          {/* Skills */}
          <section className="space-y-6">
            <div className="rounded-2xl border border-slate-200 bg-white/80 p-6">
              <h2 className="text-xl font-bold text-[#14104a]">🎓 I can teach</h2>
              <div className="mt-4 flex flex-wrap gap-2">
                {teachSkills.map((s) => (
                  <span
                    key={s}
                    className="rounded-full bg-sky-100 px-3 py-1 text-sm font-medium text-sky-700"
                  >
                    {s}
                  </span>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white/80 p-6">
              <h2 className="text-xl font-bold text-[#14104a]">🎯 I want to learn</h2>
              <div className="mt-4 flex flex-wrap gap-2">
                {learnSkills.map((s) => (
                  <span
                    key={s}
                    className="rounded-full bg-pink-100 px-3 py-1 text-sm font-medium text-pink-700"
                  >
                    {s}
                  </span>
                ))}
              </div>
            </div>

            <Link
              to="/profile"
              className="block rounded-2xl border-2 border-dashed border-indigo-200 p-4 text-center font-semibold text-indigo-600 transition hover:border-indigo-400 hover:bg-violet-50"
            >
              + Edit my skills
            </Link>
          </section>
        </div>
      </main>
    </div>
  )
}

export default Dashboard