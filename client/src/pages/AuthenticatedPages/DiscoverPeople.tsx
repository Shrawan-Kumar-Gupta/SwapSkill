import { Link } from 'react-router-dom'

function DiscoverPeople() {
  return (
    <div className="min-h-screen bg-[#fdfbff] px-6 py-10 font-sans text-slate-900">
      <div className="mx-auto max-w-5xl">
        <Link to="/dashboard" className="font-medium text-indigo-600 hover:underline">
          ← Back to dashboard
        </Link>
        <h1 className="mt-6 text-4xl font-extrabold tracking-tight text-[#14104a]">
          Discover people
        </h1>
        <p className="mt-3 text-slate-500">Browse learners and find your skill match.</p>
      </div>
    </div>
  )
}

export default DiscoverPeople