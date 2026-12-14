import { useState } from 'react'
import { useSession } from '@clerk/react'
import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_KEY as string | undefined

interface Check {
  name: string
  ok: boolean
  detail: string
  fix?: string
}

function decodeToken(token: string) {
  try {
    const payload = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
    return JSON.parse(atob(payload))
  } catch {
    return null
  }
}

function hintFor(err: { code?: string; message: string }) {
  const m = err.message.toLowerCase()
  if (err.code === 'PGRST125') {
    return 'The Supabase URL is wrong. It must end at .supabase.co with nothing after it.'
  }
  if (err.code === 'PGRST204' || m.includes('column')) {
    return 'A column is missing. Run the repair SQL script in the Supabase SQL Editor.'
  }
  if (err.code === 'PGRST205' || m.includes('could not find the table')) {
    return 'A table is missing. Run the repair SQL script in the Supabase SQL Editor.'
  }
  if (err.code === '42501' || m.includes('row-level security') || m.includes('permission denied')) {
    return 'The database blocked this. Re-run the repair SQL script (it recreates policies and grants).'
  }
  if (err.code === 'PGRST301' || m.includes('jwt')) {
    return 'Supabase does not accept the Clerk token. Check Third Party Auth in Supabase and the Supabase integration in Clerk, then log out and in again.'
  }
  return 'Copy this message and send it for help.'
}

function DebugSupabase() {
  const { session } = useSession()
  const [checks, setChecks] = useState<Check[]>([])
  const [running, setRunning] = useState(false)

  const run = async () => {
    const out: Check[] = []
    const add = (c: Check) => {
      out.push(c)
      setChecks([...out])
    }

    setRunning(true)
    setChecks([])

    try {
      const urlOk = !!url && /^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url)
      add({
        name: 'Supabase URL',
        ok: urlOk,
        detail: url ?? 'missing',
        fix: urlOk ? undefined : 'It must look like https://xxxx.supabase.co with nothing after .co (no slash at the end). Restart npm run dev after editing .env.',
      })
      add({
        name: 'Supabase key',
        ok: !!key,
        detail: key ? `${key.slice(0, 14)}...` : 'missing',
        fix: key ? undefined : 'Add VITE_SUPABASE_KEY to client/.env and restart npm run dev.',
      })
      if (!url || !key) return

      if (!session) {
        add({ name: 'Clerk session', ok: false, detail: 'not found', fix: 'Log out and log in again.' })
        return
      }

      const token = await session.getToken()
      const claims = token ? decodeToken(token) : null
      const me = claims?.sub as string | undefined
      add({
        name: 'Login token',
        ok: claims?.role === 'authenticated' && !!me,
        detail: `role = ${claims?.role ?? 'missing'}, user = ${me ?? 'missing'}`,
        fix:
          claims?.role === 'authenticated'
            ? undefined
            : 'Activate the Supabase integration in the Clerk dashboard, then log out and log in again.',
      })
      if (!token || !me) return

      const supabase = createClient(url, key, { accessToken: async () => token })

      const p = await supabase.from('profiles').select('user_id, username').limit(1)
      add({
        name: 'profiles table (with username column)',
        ok: !p.error,
        detail: p.error ? `${p.error.code}: ${p.error.message}` : 'OK',
        fix: p.error ? hintFor(p.error) : undefined,
      })

      const r = await supabase.from('requests').select('id').limit(1)
      add({
        name: 'requests table',
        ok: !r.error,
        detail: r.error ? `${r.error.code}: ${r.error.message}` : 'OK',
        fix: r.error ? hintFor(r.error) : undefined,
      })

      // Can this user write to their own profile row?
      const w = await supabase
        .from('profiles')
        .upsert({ user_id: me }, { onConflict: 'user_id', ignoreDuplicates: true })
      add({
        name: 'Can save your own profile',
        ok: !w.error,
        detail: w.error ? `${w.error.code}: ${w.error.message}` : 'OK',
        fix: w.error ? hintFor(w.error) : undefined,
      })

      const mine = await supabase
        .from('profiles')
        .select('username, teach, learn')
        .eq('user_id', me)
        .maybeSingle()
      add({
        name: 'Your profile row',
        ok: !mine.error && !!mine.data,
        detail: mine.error
          ? `${mine.error.code}: ${mine.error.message}`
          : mine.data
            ? `username: ${mine.data.username ?? '(not set)'} · teach ${mine.data.teach?.length ?? 0} · learn ${mine.data.learn?.length ?? 0}`
            : 'No profile saved yet',
        fix: mine.error ? hintFor(mine.error) : mine.data ? undefined : 'Open My profile, fill it in, and click Save.',
      })

      const others = await supabase
        .from('profiles')
        .select('user_id', { count: 'exact', head: true })
        .neq('user_id', me)
      add({
        name: 'Other members visible in Discover',
        ok: !others.error,
        detail: others.error
          ? `${others.error.code}: ${others.error.message}`
          : `${others.count ?? 0} other profile(s)`,
        fix: others.error
          ? hintFor(others.error)
          : (others.count ?? 0) === 0
            ? 'Not an error, but Discover is empty until a second account saves a profile with skills.'
            : undefined,
      })

      const sent = await supabase
        .from('requests')
        .select('id', { count: 'exact', head: true })
        .eq('sender_id', me)
      const received = await supabase
        .from('requests')
        .select('id', { count: 'exact', head: true })
        .eq('receiver_id', me)
      add({
        name: 'Your requests',
        ok: !sent.error && !received.error,
        detail: `${sent.count ?? 0} sent · ${received.count ?? 0} received`,
        fix: sent.error ? hintFor(sent.error) : received.error ? hintFor(received.error) : undefined,
      })
    } catch (err) {
      add({
        name: 'Unexpected error',
        ok: false,
        detail: err instanceof Error ? err.message : String(err),
      })
    } finally {
      setRunning(false)
    }
  }

  const failed = checks.filter((c) => !c.ok).length

  return (
    <div className="min-h-screen bg-[#fdfbff] px-6 py-10 font-sans">
      <div className="mx-auto max-w-3xl">
        <h1 className="text-3xl font-extrabold text-[#14104a]">SkillSwap health check</h1>
        <p className="mt-2 text-slate-500">
          Temporary page. It tests every connection in one click. Delete it before deploying.
        </p>

        <button
          onClick={run}
          disabled={running}
          className="mt-6 rounded-xl bg-indigo-600 px-6 py-3 font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
        >
          {running ? 'Running...' : 'Run all checks'}
        </button>

        {checks.length > 0 && !running && (
          <p
            className={`mt-6 rounded-xl p-4 font-semibold ${
              failed === 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'
            }`}
          >
            {failed === 0 ? '✓ Everything is connected correctly.' : `✗ ${failed} check(s) failed. Fix the first red one first.`}
          </p>
        )}

        <ul className="mt-6 space-y-3">
          {checks.map((c) => (
            <li
              key={c.name}
              className={`rounded-xl border p-4 ${
                c.ok ? 'border-emerald-200 bg-emerald-50/60' : 'border-red-200 bg-red-50'
              }`}
            >
              <p className="font-bold text-[#14104a]">
                {c.ok ? '✓' : '✗'} {c.name}
              </p>
              <p className="mt-1 break-words text-sm text-slate-600">{c.detail}</p>
              {c.fix && <p className="mt-2 text-sm font-semibold text-indigo-700">→ {c.fix}</p>}
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

export default DebugSupabase