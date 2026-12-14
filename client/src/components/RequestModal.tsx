import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { calcMatch, norm } from '../lib/match'
import type { NewRequest, PublicProfile } from '../lib/profiles'

type Skills = { teach: string[]; learn: string[] }

const selectClass =
  'mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-slate-900 outline-none transition ' +
  'focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100'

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
            <h2 className="text-2xl font-extrabold tracking-tight text-[#14104a]">Request a swap</h2>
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

export default RequestModal