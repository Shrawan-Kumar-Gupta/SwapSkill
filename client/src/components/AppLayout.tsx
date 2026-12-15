import { useState } from 'react'
import { Link, NavLink, Outlet } from 'react-router-dom'
import { UserButton } from '@clerk/react'
import { useBadges } from '../hooks/useBadges'
import CallProvider from './CallProvider'

const links = [
  { to: '/dashboard', label: 'Dashboard' },
  { to: '/discover', label: 'Discover' },
  { to: '/requests', label: 'Requests', badge: 'requests' as const },
  { to: '/chat', label: 'Chat', badge: 'messages' as const },
  { to: '/profile', label: 'My profile' },
]

const linkClass = ({ isActive }: { isActive: boolean }) =>
  'relative flex items-center py-1 font-medium transition-colors hover:text-indigo-600 ' +
  'after:absolute after:bottom-0 after:left-0 after:h-0.5 after:w-full after:origin-left ' +
  'after:rounded-full after:bg-indigo-600 after:transition-transform after:duration-300 ' +
  (isActive
    ? 'text-indigo-600 after:scale-x-100'
    : 'text-[#14104a] after:scale-x-0 hover:after:scale-x-100')

function Badge({ count }: { count: number }) {
  if (count <= 0) return null
  return (
    <span className="ml-1.5 rounded-full bg-indigo-600 px-2 py-0.5 text-xs font-bold text-white">
      {count > 99 ? '99+' : count}
    </span>
  )
}

function AppLayout() {
  const badges = useBadges()
  const [open, setOpen] = useState(false)

  const countFor = (badge?: 'requests' | 'messages') =>
    badge === 'requests' ? badges.pendingRequests : badge === 'messages' ? badges.unreadMessages : 0

  return (
    <CallProvider>
      <div className="min-h-screen bg-[#fdfbff] font-sans text-slate-900">
        <header className="sticky top-0 z-40 h-16 border-b border-slate-100 bg-white/85 backdrop-blur">
          <nav className="mx-auto flex h-full max-w-7xl items-center justify-between px-6">
            <Link to="/dashboard" className="text-3xl font-extrabold tracking-tight text-[#14104a]">
              Skill<span className="text-indigo-600">Swap</span>
            </Link>

            {/* Desktop links */}
            <div className="hidden items-center gap-7 md:flex">
              {links.map((l) => (
                <NavLink key={l.to} to={l.to} className={linkClass}>
                  {l.label}
                  <Badge count={countFor(l.badge)} />
                </NavLink>
              ))}
              <UserButton />
            </div>

            {/* Mobile controls */}
            <div className="flex items-center gap-4 md:hidden">
              {badges.unreadMessages + badges.pendingRequests > 0 && (
                <span className="h-2.5 w-2.5 rounded-full bg-indigo-600" />
              )}
              <UserButton />
              <button
                onClick={() => setOpen((o) => !o)}
                aria-label="Menu"
                className="rounded-lg p-2 text-[#14104a] hover:bg-violet-100"
              >
                <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                  {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
                </svg>
              </button>
            </div>
          </nav>

          {/* Mobile menu panel */}
          {open && (
            <div className="absolute inset-x-0 top-16 border-b border-slate-100 bg-white px-6 pb-4 shadow-xl md:hidden">
              <div className="flex flex-col gap-1 pt-2">
                {links.map((l) => (
                  <NavLink
                    key={l.to}
                    to={l.to}
                    onClick={() => setOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center rounded-xl px-4 py-3 text-lg font-semibold ${
                        isActive ? 'bg-violet-100 text-indigo-700' : 'text-[#14104a] hover:bg-violet-50'
                      }`
                    }
                  >
                    {l.label}
                    <Badge count={countFor(l.badge)} />
                  </NavLink>
                ))}
              </div>
            </div>
          )}
        </header>

        <Outlet context={badges} />
      </div>
    </CallProvider>
  )
}

export default AppLayout