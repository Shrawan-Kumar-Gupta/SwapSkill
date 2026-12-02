const stats = [
  { value: '2,400+', label: 'Curious learners' },
  { value: '150+', label: 'Skills to swap' },
  { value: '1,200+', label: 'Matches made' },
  { value: '$0', label: 'Cost to join' },
]

const steps = [
  {
    title: 'Create your profile',
    text: 'Tell us what you can teach and what you want to learn.',
    emoji: '📝',
  },
  {
    title: 'Get matched',
    text: 'We connect you with people whose skills fit yours, with a skill match score.',
    emoji: '🤝',
  },
  {
    title: 'Swap and grow',
    text: 'Meet online or in person, trade knowledge, and learn together for free.',
    emoji: '🚀',
  },
]

const values = [
  {
    title: 'Learn together',
    text: 'Everyone is both a teacher and a student. Knowledge grows when it is shared.',
    bg: 'bg-sky-100',
    color: 'text-sky-600',
    emoji: '👥',
  },
  {
    title: 'No payments',
    text: 'Skills are traded for skills. No fees, no subscriptions, no barriers.',
    bg: 'bg-emerald-100',
    color: 'text-emerald-600',
    emoji: '🛡️',
  },
  {
    title: 'Real people, real skills',
    text: 'Every member is a real person with real experience to share.',
    bg: 'bg-pink-100',
    color: 'text-pink-600',
    emoji: '💜',
  },
]

function About() {
  return (
    <div className="relative min-h-screen overflow-hidden bg-[#fdfbff] font-sans text-slate-900">
      {/* Background blobs */}
      <div className="pointer-events-none absolute -right-40 -top-20 h-[460px] w-[640px] rounded-full bg-violet-200/60 blur-3xl" />
      <div className="pointer-events-none absolute -left-32 top-[520px] h-72 w-96 rounded-full bg-emerald-100/70 blur-3xl" />

      {/* Top bar */}
      <header className="relative z-10 border-b border-slate-100">
        <nav className="mx-auto flex max-w-7xl items-center justify-between px-6 py-5">
          <a href="/" className="flex items-center gap-2 text-3xl font-extrabold tracking-tight text-[#14104a]">
            <svg className="h-9 w-9 text-indigo-600" viewBox="0 0 40 40" fill="none" stroke="currentColor" strokeWidth="3.5">
              <circle cx="15" cy="20" r="10" />
              <circle cx="25" cy="20" r="10" />
            </svg>
            <span>Skill<span className="text-indigo-600">Swap</span></span>
          </a>
          <a href="/" className="font-semibold text-[#14104a] hover:text-indigo-600">
            ← Back to home
          </a>
        </nav>
      </header>

      {/* Hero */}
      <section className="relative z-10 mx-auto max-w-4xl px-6 pb-12 pt-20 text-center">
        <span className="inline-block rounded-full bg-violet-100 px-4 py-1.5 text-sm font-semibold text-indigo-700">
          About SkillSwap
        </span>
        <h1 className="mt-6 text-5xl font-extrabold leading-[1.1] tracking-tight text-[#14104a] md:text-6xl">
          A community where{' '}
          <span className="relative inline-block text-indigo-600">
            skills
            <svg className="absolute -bottom-2 left-0 w-full" viewBox="0 0 220 14" fill="none" preserveAspectRatio="none">
              <path d="M2 10 C 60 2, 150 2, 218 8" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
            </svg>
          </span>{' '}
          are the currency.
        </h1>
        <p className="mx-auto mt-8 max-w-2xl text-xl leading-relaxed text-slate-500">
          SkillSwap helps people trade what they know for what they want to learn. No money,
          no gatekeeping, just curious people growing together.
        </p>
      </section>

      {/* Stats */}
      <section className="relative z-10 mx-auto max-w-6xl px-6 py-8">
        <div className="grid grid-cols-2 gap-5 md:grid-cols-4">
          {stats.map((s) => (
            <div
              key={s.label}
              className="rounded-2xl border border-slate-200 bg-white/80 p-6 text-center shadow-sm"
            >
              <p className="text-4xl font-extrabold text-indigo-600">{s.value}</p>
              <p className="mt-1 text-sm font-medium text-slate-500">{s.label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Mission */}
      <section className="relative z-10 mx-auto grid max-w-6xl items-center gap-12 px-6 py-16 md:grid-cols-2">
        <div>
          <h2 className="text-4xl font-extrabold tracking-tight text-[#14104a]">Our mission</h2>
          <p className="mt-6 text-lg leading-relaxed text-slate-600">
            Learning should not depend on how much money you have. Everyone has something
            valuable to teach, whether it is coding, design, a language, or running a business.
          </p>
          <p className="mt-4 text-lg leading-relaxed text-slate-600">
            We built SkillSwap to make it easy to find the right person to learn from, while
            helping someone else learn from you in return.
          </p>
        </div>
        <div className="rounded-3xl bg-gradient-to-br from-indigo-500 via-purple-500 to-pink-500 p-1 shadow-2xl shadow-indigo-200/60">
          <div className="rounded-[22px] bg-white p-8">
            <p className="text-5xl">🎯</p>
            <h3 className="mt-4 text-2xl font-bold text-[#14104a]">Share what you know.</h3>
            <h3 className="text-2xl font-bold text-indigo-600">Learn what you love.</h3>
            <p className="mt-3 text-slate-500">
              One simple idea behind everything we build.
            </p>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="relative z-10 mx-auto max-w-6xl px-6 py-12">
        <h2 className="text-center text-4xl font-extrabold tracking-tight text-[#14104a]">
          How it works
        </h2>
        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {steps.map((s, i) => (
            <div
              key={s.title}
              className="relative rounded-2xl border border-slate-200 bg-white/80 p-7 transition hover:-translate-y-1 hover:shadow-xl hover:shadow-indigo-100"
            >
              <span className="absolute -top-4 left-6 flex h-9 w-9 items-center justify-center rounded-full bg-indigo-600 font-bold text-white">
                {i + 1}
              </span>
              <p className="text-4xl">{s.emoji}</p>
              <h3 className="mt-4 text-xl font-bold text-[#14104a]">{s.title}</h3>
              <p className="mt-2 text-slate-500">{s.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Values */}
      <section className="relative z-10 mx-auto max-w-6xl px-6 py-12">
        <h2 className="text-center text-4xl font-extrabold tracking-tight text-[#14104a]">
          What we believe in
        </h2>
        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {values.map((v) => (
            <div key={v.title} className="rounded-2xl border border-slate-200 bg-white/80 p-7">
              <div className={`flex h-14 w-14 items-center justify-center rounded-2xl text-2xl ${v.bg} ${v.color}`}>
                {v.emoji}
              </div>
              <h3 className="mt-4 text-xl font-bold text-[#14104a]">{v.title}</h3>
              <p className="mt-2 text-slate-500">{v.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Call to action */}
      <section className="relative z-10 mx-auto max-w-6xl px-6 pb-20 pt-8">
        <div className="rounded-3xl bg-gradient-to-r from-indigo-600 to-purple-600 px-8 py-14 text-center shadow-2xl shadow-indigo-300/50">
          <h2 className="text-4xl font-extrabold tracking-tight text-white">
            Ready to swap your first skill?
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-lg text-indigo-100">
            Join thousands of curious learners and find your match today. It is free.
          </p>
          <a
            href="#"
            className="mt-8 inline-flex items-center gap-3 rounded-xl bg-white px-8 py-4 text-lg font-semibold text-indigo-700 transition hover:bg-indigo-50"
          >
            Join for free
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M5 12h14M13 6l6 6-6 6" />
            </svg>
          </a>
        </div>
      </section>

      {/* Footer */}
      <footer className="relative z-10 border-t border-slate-100 py-6 text-center text-sm text-slate-500">
        © {new Date().getFullYear()} SkillSwap. Share skills, grow together.
      </footer>
    </div>
  )
}

export default About