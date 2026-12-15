import ProfileCard from '../../components/ProfileCard'
import { Link } from 'react-router-dom'
import { Show, UserButton } from '@clerk/react'

const Arrow = ({ className = 'h-5 w-5' }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M5 12h14M13 6l6 6-6 6" />
  </svg>
)

const navLink =
  "relative py-1 transition-colors hover:text-indigo-600 " +
  "after:absolute after:bottom-0 after:left-0 after:h-0.5 after:w-full " +
  "after:origin-left after:scale-x-0 after:rounded-full after:bg-indigo-600 " +
  "after:transition-transform after:duration-300 hover:after:scale-x-100"

const categories = [
  {
    title: 'Technology',
    sub: 'React, Python, JavaScript...',
    bg: 'bg-sky-100',
    color: 'text-sky-500',
    icon: <path d="M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16" />,
  },
  {
    title: 'Design',
    sub: 'UI/UX, Figma, Photoshop...',
    bg: 'bg-pink-100',
    color: 'text-pink-500',
    icon: (
      <>
        <path d="M12 3a9 9 0 100 18c1.5 0 2-1 1.5-2s0-2 1.5-2h2a4 4 0 004-4c0-5-4.5-10-9-10z" />
        <circle cx="7.5" cy="11" r="1" /><circle cx="10" cy="7" r="1" /><circle cx="15" cy="7.5" r="1" />
      </>
    ),
  },
  {
    title: 'Languages',
    sub: 'English, Spanish, Japanese...',
    bg: 'bg-emerald-100',
    color: 'text-emerald-500',
    icon: <path d="M4 5h9M8.5 3v2M6 5c0 4 3 7 6 8M12 5c0 3-3 7-7 9M13 21l4-10 4 10M14.5 18h5" />,
  },
  {
    title: 'Business',
    sub: 'Marketing, Business Strategy...',
    bg: 'bg-orange-100',
    color: 'text-orange-500',
    icon: (
      <>
        <rect x="3" y="7" width="18" height="13" rx="2" />
        <path d="M9 7V5a2 2 0 012-2h2a2 2 0 012 2v2M3 13h18" />
      </>
    ),
  },
]

const profiles = [
  {
    name: 'Aarav Sharma',
    image: 'https://i.pravatar.cc/400?img=15',
    teach: 'React',
    learn: 'UI/UX Design',
    online: true,
    className: 'absolute left-0 top-8 -rotate-6',
  },
  {
    name: 'Maya Thapa',
    image: 'https://i.pravatar.cc/400?img=47',
    teach: 'UI/UX Design',
    learn: 'React',
    online: true,
    className: 'absolute right-0 top-14 rotate-6',
  },
]

const avatars = [11, 5, 12, 47]

function Home() {
  return (
    <div className="relative min-h-screen overflow-hidden bg-[#fdfbff] font-sans text-slate-900">
      {/* Background blobs */}
      <div className="pointer-events-none absolute -right-40 -top-20 h-[560px] w-[760px] rounded-full bg-violet-200/60 blur-3xl" />
      <div className="pointer-events-none absolute left-[40%] top-52 h-72 w-96 rounded-full bg-emerald-100/70 blur-3xl" />

      {/* Navbar */}
      <header className="relative z-10 border-b border-slate-100">
        <nav className="mx-auto flex max-w-7xl items-center justify-between px-6 py-5">
          <div className="flex items-center gap-10">
            <Link to="/" className="flex items-center gap-2 text-3xl font-extrabold tracking-tight text-[#14104a]">
              <svg className="h-9 w-9 text-indigo-600" viewBox="0 0 40 40" fill="none" stroke="currentColor" strokeWidth="3.5">
                <circle cx="15" cy="20" r="10" />
                <circle cx="25" cy="20" r="10" />
              </svg>
              <span>Skill<span className="text-indigo-600">Swap</span></span>
            </Link>
            <ul className="hidden items-center gap-8 text-[15px] font-medium text-[#14104a] md:flex">
              <li><a href="/about" className={navLink}>How it works</a></li>
              <li><a href="#explore" className={navLink}>Explore skills</a></li>
              <li><a href="#community" className={navLink}>Community</a></li>
              <li><Link to="/about" className={navLink}>About</Link></li>
            </ul>
          </div>

          <div className="flex items-center gap-6">
  <Show when="signed-out">
    <Link to="/login" className="font-semibold text-[#14104a] hover:text-indigo-600">
      Log in
    </Link>
    <Link
      to="/signup"
      className="flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 font-semibold text-white shadow-lg shadow-indigo-300/50 transition hover:bg-indigo-700"
    >
      Join for free <Arrow className="h-4 w-4" />
    </Link>
  </Show>

  <Show when="signed-in">
    <UserButton />
  </Show>
</div>
        </nav>
      </header>

      {/* Hero */}
      <main className="relative z-10 mx-auto grid max-w-7xl items-center gap-12 px-6 pb-10 pt-16 lg:grid-cols-2">
        {/* Left */}
        <section>
          <h1 className="text-5xl font-extrabold leading-[1.1] tracking-tight text-[#14104a] md:text-7xl">
            Share what you know.
            <br />
            <span className="relative inline-block text-indigo-600">
              Learn
              <svg className="absolute -bottom-3 left-0 w-full" viewBox="0 0 220 14" fill="none" preserveAspectRatio="none">
                <path d="M2 10 C 60 2, 150 2, 218 8" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
              </svg>
            </span>{' '}
            what you love.
          </h1>

          <p className="mt-10 max-w-md text-xl leading-relaxed text-slate-500">
            Trade skills, meet curious people, and grow together — no money needed.
          </p>

          <div className="mt-8 flex flex-wrap gap-4">
            <Link
              to="/signup"
              className="flex items-center gap-3 rounded-xl bg-indigo-600 px-8 py-4 text-lg font-semibold text-white shadow-lg shadow-indigo-300/50 transition hover:bg-indigo-700"
            >
              Find your match <Arrow />
            </Link>
            <a
              href="#how"
              className="flex items-center gap-3 rounded-xl border-2 border-indigo-200 bg-white/70 px-8 py-4 text-lg font-semibold text-[#14104a] transition hover:border-indigo-400"
            >
              <svg className="h-5 w-5 text-indigo-600" viewBox="0 0 24 24" fill="currentColor"><path d="M6 4l14 8-14 8z" /></svg>
              How it works
            </a>
          </div>

          <div className="mt-8 flex items-center gap-4">
            <div className="flex -space-x-3">
              {avatars.map((n) => (
                <img
                  key={n}
                  src={`https://i.pravatar.cc/100?img=${n}`}
                  alt="member"
                  className="h-14 w-14 rounded-full border-4 border-white object-cover"
                />
              ))}
              <span className="z-10 flex h-14 w-14 items-center justify-center rounded-full border-4 border-white bg-violet-100 font-bold text-indigo-700">
                +2k
              </span>
            </div>
            <p className="text-slate-500">Join 2,400+ curious learners</p>
          </div>
        </section>

        {/* Right: match cards */}
        <section className="relative mx-auto h-[440px] w-full max-w-[640px]">
          {/* Profile cards from array */}
          {profiles.map((p) => (
            <ProfileCard key={p.name} {...p} />
          ))}

          {/* Dashed arcs */}
          <svg className="absolute left-1/2 top-0 h-full w-48 -translate-x-1/2 text-indigo-600" viewBox="0 0 200 440" fill="none">
            <path d="M10 70 Q 100 -10 190 60" stroke="currentColor" strokeWidth="2" strokeDasharray="6 6" />
            <path d="M10 330 Q 100 400 190 320" stroke="currentColor" strokeWidth="2" strokeDasharray="6 6" />
          </svg>

          {/* Match badge */}
          <div className="absolute left-1/2 top-40 -translate-x-1/2 rounded-2xl bg-violet-200/90 px-6 py-4 text-center text-[#14104a] shadow-lg backdrop-blur">
            <p className="text-3xl font-extrabold">🤝 92%</p>
            <p className="text-lg font-semibold">skill match</p>
          </div>

          {/* Sparkles */}
          <svg className="absolute -top-4 right-2 h-14 w-14 text-indigo-600" viewBox="0 0 60 60" stroke="currentColor" strokeWidth="5" strokeLinecap="round">
            <path d="M10 8l4 14M32 6l-2 14M52 20l-14 8" />
          </svg>
        </section>
      </main>

      {/* Categories */}
      <section id="explore" className="relative z-10 mx-auto max-w-7xl px-6 py-10">
        <h2 className="text-center text-4xl font-extrabold tracking-tight text-[#14104a]">
          Discover skills worth sharing
        </h2>
        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {categories.map((c) => (
            <a
              key={c.title}
              href="#"
              className="group relative flex items-center gap-4 rounded-2xl border border-slate-200 bg-white/80 p-5 transition hover:-translate-y-1 hover:shadow-xl hover:shadow-indigo-100"
            >
              <div className={`flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl ${c.bg} ${c.color}`}>
                <svg className="h-8 w-8" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  {c.icon}
                </svg>
              </div>
              <div className="min-w-0">
                <h3 className="text-lg font-bold text-[#14104a]">{c.title}</h3>
                <p className="truncate pr-8 text-sm text-slate-500">{c.sub}</p>
              </div>
              <span className="absolute bottom-4 right-4 flex h-8 w-8 items-center justify-center rounded-full bg-violet-100 text-indigo-600 transition group-hover:bg-indigo-600 group-hover:text-white">
                <Arrow className="h-4 w-4" />
              </span>
            </a>
          ))}
        </div>
      </section>

      {/* Bottom banner */}
      <section id="community" className="relative z-10 mx-auto max-w-7xl px-6 pb-14">
        <div className="grid divide-y divide-indigo-200 rounded-3xl bg-violet-100/80 py-6 text-lg font-semibold text-[#14104a] md:grid-cols-3 md:divide-x md:divide-y-0">
          <div className="flex items-center justify-center gap-4 py-3">
            <svg className="h-9 w-9 text-indigo-700" viewBox="0 0 24 24" fill="currentColor">
              <circle cx="9" cy="8" r="3.5" /><circle cx="17" cy="9" r="2.5" />
              <path d="M2 20c0-4 3-6 7-6s7 2 7 6zM16 14c3 0 6 1.5 6 5h-4.5" />
            </svg>
            Learn together
          </div>
          <div className="flex items-center justify-center gap-4 py-3">
            <svg className="h-9 w-9 text-indigo-700" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 2l8 3v6c0 5-3.5 9-8 11-4.5-2-8-6-8-11V5z" />
              <path d="M8.5 12l2.5 2.5 4.5-5" stroke="white" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            No payments
          </div>
          <div className="flex items-center justify-center gap-4 py-3">
            <svg className="h-9 w-9 text-indigo-700" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
              <path d="M12 21s-8-5.2-8-11a4.5 4.5 0 018-2.8A4.5 4.5 0 0120 10c0 5.800-8 11-8 11z" />
            </svg>
            Real people, real skills
          </div>
        </div>
      </section>
    </div>
  )
}

export default Home